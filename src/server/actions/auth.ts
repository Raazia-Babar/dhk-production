"use server";
import { db } from "@/db";
import { users, sessions, passwordResetTokens } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { verify, hash } from "@node-rs/argon2";
import { createSession } from "@/lib/auth";
import { Resend } from "resend";
import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import { allowRequest, requestIp } from "@/lib/rate-limit";
type Result = {success?: boolean; error?: string; role?: "admin" | "staff"};
const emailSchema = z.string().trim().email().max(254).toLowerCase();
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
export async function loginAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const email = emailSchema.safeParse(formData.get("email"));
  const password = z.string().min(1).max(128).safeParse(formData.get("password"));
  const invalid = {error:"Invalid email or password."};
  try {
    if (!await allowRequest("login-ip", await requestIp(), 30, 900)) return invalid;
    if (!email.success || !password.success) return invalid;
    if (!await allowRequest("login-email", email.data, 5, 900)) return invalid;
    const [user] = await db.select().from(users).where(eq(users.email,email.data)).limit(1);
    if (!user?.passwordHash || (user.role !== "admin" && user.role !== "staff")) return invalid;
    if (!await verify(user.passwordHash,password.data)) return invalid;
    await createSession(user.id);
    return {success:true,role:user.role};
  } catch { return invalid; }
}
export async function forgotPasswordAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const email = emailSchema.safeParse(formData.get("email"));
  try {
    if (!await allowRequest("forgot-ip", await requestIp(), 15, 3600)) return {success:true};
    if (!email.success) return {error:"Enter a valid email."};
    if (!await allowRequest("forgot-email", email.data, 3, 3600)) return {success:true};
    const [user] = await db.select().from(users).where(eq(users.email,email.data)).limit(1);
    const from = process.env.BOOKING_EMAIL_FROM;
    const key = process.env.RESEND_API_KEY;
    const base = process.env.NEXT_PUBLIC_APP_URL;
    if (!user?.passwordHash || !["admin","staff"].includes(user.role) || !from || !key || !base) return {success:true};
    const token = randomBytes(32).toString("hex");
    const link = new URL("/reset-password",base);
    link.searchParams.set("token",token);
    const issued = await db.transaction(async tx => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('dhk-password-reset'),hashtext(${user.id}))`);
      const [existing] = await tx.select().from(passwordResetTokens).where(eq(passwordResetTokens.userId,user.id)).limit(1);
      if (existing && existing.expiresAt.getTime() > Date.now()+59*60*1000) return false;
      await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId,user.id));
      await tx.insert(passwordResetTokens).values({userId:user.id,token:digest(token),expiresAt:new Date(Date.now()+3600000)});
      return true;
    });
    if (issued) {
      const result = await new Resend(key).emails.send({from,to:user.email,subject:"DHK Productions - Password reset",text:`Reset your password using this link: ${link.toString()}\nExpires in one hour. Ignore if not requested.`});
      if (result.error) console.error("Password reset delivery failed.");
    }
  } catch { console.error("Password reset request failed."); }
  return {success:true};
}
export async function resetPasswordAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const parsed = z.object({token:z.string().regex(/^[a-f0-9]{64}$/),password:z.string().min(8).max(128)}).safeParse({token:formData.get("token"),password:formData.get("password")});
  if (!parsed.success) return {error:"Invalid reset link or password (8–128 characters required)."};
  try {
    if (!await allowRequest("reset-ip", await requestIp(), 20, 900)) return {error:"Unable to reset password. Try again later."};
    const token = digest(parsed.data.token);
    const [candidate] = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.token,token)).limit(1);
    if (!candidate || candidate.expiresAt.getTime() <= Date.now()) return {error:"Invalid or expired token."};
    const passwordHash = await hash(parsed.data.password);
    const ok = await db.transaction(async tx => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('dhk-password-reset'),hashtext(${candidate.userId}))`);
      const [record] = await tx.select().from(passwordResetTokens).where(eq(passwordResetTokens.token,token)).for("update").limit(1);
      if (!record || record.expiresAt.getTime() <= Date.now()) return false;
      const [user] = await tx.select().from(users).where(eq(users.id,record.userId)).limit(1);
      if (!user?.passwordHash || !["admin","staff"].includes(user.role)) return false;
      await tx.update(users).set({passwordHash}).where(eq(users.id,user.id));
      await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId,user.id));
      await tx.delete(sessions).where(eq(sessions.userId,user.id));
      return true;
    });
    return ok ? {success:true} : {error:"Invalid or expired token."};
  } catch { return {error:"Unable to reset password."}; }
}