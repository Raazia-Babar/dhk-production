import "server-only";
import { db } from "@/db";
import { requestRateLimits } from "@/db/schema";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";

// Trust only the platform-managed header on Vercel.
export async function requestIp() {
  const h = await headers();
  const ip = process.env.VERCEL === "1"
    ? h.get("x-vercel-forwarded-for")?.trim()
    : undefined;
  return ip && isIP(ip) ? ip.toLowerCase() : "unknown";
}

export async function allowRequest(scope: string, identity: string, limit: number, seconds: number) {
  const secret = process.env.BOOKING_VERIFICATION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Rate limit secret missing.");
  const key = createHmac("sha256", secret).update(JSON.stringify([scope, identity])).digest("hex");
  const [row] = await db.insert(requestRateLimits).values({
    key, count: 1, expiresAt: sql`now() + (${seconds} * interval '1 second')`,
  }).onConflictDoUpdate({
    target: requestRateLimits.key,
    set: {
      count: sql`case when ${requestRateLimits.expiresAt} <= now() then 1 else least(${requestRateLimits.count} + 1, ${limit + 1}) end`,
      expiresAt: sql`case when ${requestRateLimits.expiresAt} <= now() then now() + (${seconds} * interval '1 second') else ${requestRateLimits.expiresAt} end`,
    },
  }).returning({ count: requestRateLimits.count });
  return !!row && row.count <= limit;
}