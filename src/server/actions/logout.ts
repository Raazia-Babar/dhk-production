"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { sha256 } from "@oslojs/crypto/sha2";
import { encodeHexLowerCase } from "@oslojs/encoding";

export async function logoutAction() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("session");

  if (sessionCookie) {
    const tokenHash = encodeHexLowerCase(sha256(new TextEncoder().encode(sessionCookie.value)));
    await db.delete(sessions).where(eq(sessions.id, tokenHash));
  }

  cookieStore.delete("session");
  redirect("/login");
}