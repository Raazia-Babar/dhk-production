import "server-only";
import { cookies } from "next/headers";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { sha256 } from "@oslojs/crypto/sha2";
import { encodeHexLowerCase } from "@oslojs/encoding";

// Creates a secure session
export async function createSession(userId: string) {
  const sessionId = crypto.randomUUID();
  const cookieStore = await cookies();
  const old = cookieStore.get("session")?.value;
  if (old) await db.delete(sessions).where(eq(sessions.id, encodeHexLowerCase(sha256(new TextEncoder().encode(old)))));
  const sessionToken = sha256(new TextEncoder().encode(sessionId));
  const sessionIdHash = encodeHexLowerCase(sessionToken);
  
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7); // 7 days
  
  await db.insert(sessions).values({
    id: sessionIdHash,
    userId,
    expiresAt,
  });

  cookieStore.set("session", sessionId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

// Validates the current session from cookies
export async function validateSession() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("session");
  
  if (!sessionCookie) return { user: null, session: null };

  const token = sessionCookie.value;
  const tokenHash = encodeHexLowerCase(sha256(new TextEncoder().encode(token)));

  const result = await db
    .select({ user: { id: users.id, email: users.email, firstName: users.firstName, lastName: users.lastName, role: users.role, phone: users.phone, imageUrl: users.imageUrl, bio: users.bio, createdAt: users.createdAt }, session: sessions })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, tokenHash))
    .limit(1);

  if (result.length === 0) return { user: null, session: null };

  const { user, session } = result[0];

  // If session expired, delete it
  if (Date.now() >= session.expiresAt.getTime()) {
    await db.delete(sessions).where(eq(sessions.id, tokenHash));
    return { user: null, session: null };
  }

  return { user, session };
}