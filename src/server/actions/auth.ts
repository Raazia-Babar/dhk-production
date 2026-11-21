"use server";

import { db } from "@/db";
import { users, passwordResetTokens } from "@/db/schema"; 
import { eq } from "drizzle-orm";
import { verify, hash } from "@node-rs/argon2";
import { createSession } from "@/lib/auth";
import { Resend } from "resend";
import { randomUUID } from "crypto";

const resend = new Resend(process.env.RESEND_API_KEY);

// ─── 1. LOGIN ACTION ──────────────────────────────────────
export async function loginAction(prevState: any, formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  if (!user || !user.passwordHash) {
    return { error: "Invalid email or password." };
  }

  const isValidPassword = await verify(user.passwordHash, password);

  if (!isValidPassword) {
    return { error: "Invalid email or password." };
  }

  if (user.role !== "admin" && user.role !== "staff") {
    return { error: "You do not have permission to access this portal." };
  }

  await createSession(user.id);

  return { success: true, role: user.role };
}

// ─── 2. FORGOT PASSWORD ACTION ────────────────────────────
export async function forgotPasswordAction(prevState: any, formData: FormData) {
  const email = formData.get("email") as string;
  if (!email) return { error: "Email is required." };

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  
  // Security: Always return success even if email doesn't exist
  if (user) {
    const token = randomUUID();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1 hour

    await db.insert(passwordResetTokens).values({
      userId: user.id,
      token,
      expiresAt,
    });

    const resetLink = `${process.env.NEXT_PUBLIC_APP_URL}/reset-password?token=${token}`;

    try {
      await resend.emails.send({
        from: "DHK Productions <onboarding@resend.dev>",
        to: email, // In production, this will be the user's real email
        subject: "Password Reset Request - DHK Productions",
        html: `
          <div style="font-family: Arial; padding: 20px; background: #0B0B0F; color: #fff; border-radius: 8px;">
            <h2 style="color: #D4AF37;">Password Reset</h2>
            <p>You requested to reset your password. Click the button below to set a new one.</p>
            <a href="${resetLink}" style="background: #D4AF37; color: #000; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; margin-top: 16px; font-weight: bold;">Reset Password</a>
            <p style="margin-top: 20px; font-size: 12px; color: #9A9AAB;">This link expires in 1 hour. If you didn't request this, ignore this email.</p>
          </div>
        `,
      });
    } catch (e) {
      console.error("Failed to send reset email:", e);
      return { error: "Failed to send reset email." };
    }
  }

  // Always return success for security (don't reveal if email exists)
  return { success: true };
}

// ─── 3. RESET PASSWORD ACTION ─────────────────────────────
export async function resetPasswordAction(prevState: any, formData: FormData) {
  const token = formData.get("token") as string;
  const password = formData.get("password") as string;

  if (!token || !password) return { error: "Missing required data." };

  const [resetToken] = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.token, token)).limit(1);
  
  if (!resetToken) return { error: "Invalid or expired token." };
  if (Date.now() >= resetToken.expiresAt.getTime()) return { error: "Token has expired." };

  const passwordHash = await hash(password);
  
  await db.update(users).set({ passwordHash }).where(eq(users.id, resetToken.userId));
  await db.delete(passwordResetTokens).where(eq(passwordResetTokens.id, resetToken.id));

  return { success: true };
}