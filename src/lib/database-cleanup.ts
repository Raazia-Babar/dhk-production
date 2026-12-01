import "server-only";

import { db } from "@/db";

import {
  requestRateLimits,
  sessions,
  passwordResetTokens,
  bookingVerificationCodes,
  bookingAccessSessions,
} from "@/db/schema";

import { and, lte } from "drizzle-orm";

export async function cleanupExpiredRecords() {
  const now = new Date();

  // Keep OTP request history for at least
  // 24 hours to preserve rate limiting.

  const otpRetentionDate = new Date(
    now.getTime() - 24 * 60 * 60 * 1000
  );

  return await db.transaction(async (tx) => {
    const expiredBookingSessions = await tx
      .delete(bookingAccessSessions)
      .where(
        lte(bookingAccessSessions.expiresAt, now)
      )
      .returning({
        id: bookingAccessSessions.id,
      });

    const expiredVerificationCodes = await tx
      .delete(bookingVerificationCodes)
      .where(
        and(
          lte(
            bookingVerificationCodes.expiresAt,
            now
          ),
          lte(
            bookingVerificationCodes.lastSentAt,
            otpRetentionDate
          )
        )
      )
      .returning({
        bookingId:
          bookingVerificationCodes.bookingId,
      });

    const expiredLoginSessions = await tx
      .delete(sessions)
      .where(
        lte(sessions.expiresAt, now)
      )
      .returning({
        id: sessions.id,
      });

    const expiredPasswordResetTokens = await tx
      .delete(passwordResetTokens)
      .where(
        lte(passwordResetTokens.expiresAt, now)
      )
      .returning({
        id: passwordResetTokens.id,
      });

    const expiredRateLimits = await tx.delete(requestRateLimits)
      .where(lte(requestRateLimits.expiresAt, now))
      .returning({ key: requestRateLimits.key });

    const result = {
      rateLimits: expiredRateLimits.length,
      bookingAccessSessions:
        expiredBookingSessions.length,

      bookingVerificationCodes:
        expiredVerificationCodes.length,

      loginSessions:
        expiredLoginSessions.length,

      passwordResetTokens:
        expiredPasswordResetTokens.length,

      totalDeleted:
        expiredRateLimits.length +
        expiredBookingSessions.length +
        expiredVerificationCodes.length +
        expiredLoginSessions.length +
        expiredPasswordResetTokens.length,
    };

    return result;
  });
}