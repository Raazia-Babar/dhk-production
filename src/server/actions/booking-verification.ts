"use server";

import { db } from "@/db";

import {
  bookings,
  users,
  bookingVerificationCodes,
  bookingAccessSessions,
} from "@/db/schema";

import {
  eq,
  and,
  sql,
} from "drizzle-orm";

import {
  randomInt,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import { cookies } from "next/headers";
import { z } from "zod";
import { allowRequest, requestIp } from "@/lib/rate-limit";

import {
  sendBookingVerificationEmail,
} from "@/lib/booking-verification-email";

import {
  BOOKING_ACCESS_COOKIE,
  BOOKING_ACCESS_DURATION,
  hashBookingAccessToken,
  hashBookingVerificationCode,
} from "@/lib/booking-access";

const OTP_EXPIRY = 10 * 60 * 1000;
const RESEND_COOLDOWN = 60 * 1000;
const MAX_ATTEMPTS = 5;
const MAX_REQUESTS_PER_HOUR = 5;
const REQUEST_WINDOW = 60 * 60 * 1000;

const lookupSchema = z.object({
  referenceCode: z
    .string()
    .trim()
    .min(3)
    .max(100)
    .toUpperCase(),

  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .toLowerCase(),
});

const verificationSchema =
  lookupSchema.extend({
    code: z.string().regex(/^\d{6}$/),
  });

const genericMessage =
  "If your booking details are correct, a verification code will be sent to your email.";

async function findBooking(
  referenceCode: string,
  email: string
) {
  const [booking] = await db
    .select({
      id: bookings.id,
      email: users.email,
    })
    .from(bookings)
    .innerJoin(
      users,
      eq(bookings.customerId, users.id)
    )
    .where(
      and(
        eq(
          bookings.referenceCode,
          referenceCode
        ),

        eq(users.email, email)
      )
    )
    .limit(1);

  return booking;
}

// ─── REQUEST VERIFICATION CODE ──────────────

export async function requestBookingVerificationAction(
  input: unknown
) {
  try {
    if (!await allowRequest("otp-send-ip", await requestIp(), 20, 3600)) return {success:true, message:genericMessage};
    const parsed =
      lookupSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        error:
          "Enter a valid booking reference and email.",
      };
    }

    const booking = await findBooking(
      parsed.data.referenceCode,
      parsed.data.email
    );

    // Do not expose whether a booking exists.

    if (!booking) {
      return {
        success: true,
        message: genericMessage,
      };
    }

    const code = String(
      randomInt(0, 1000000)
    ).padStart(6, "0");

    const codeHash =
      hashBookingVerificationCode(
        booking.id,
        code
      );

    const shouldSend =
      await db.transaction(async (tx) => {
        await tx.execute(
          sql`
            SELECT pg_advisory_xact_lock(
              hashtext('dhk-booking-verification'),
              hashtext(${booking.id})
            )
          `
        );

        const now = new Date();

        const [existing] = await tx
          .select()
          .from(bookingVerificationCodes)
          .where(
            eq(
              bookingVerificationCodes.bookingId,
              booking.id
            )
          )
          .limit(1);

        if (
          existing &&
          now.getTime() -
            existing.lastSentAt.getTime() <
            RESEND_COOLDOWN
        ) {
          return false;
        }

        const sameWindow =
          existing &&
          now.getTime() -
            existing.windowStartedAt.getTime() <
            REQUEST_WINDOW;

        const requestCount = sameWindow
          ? existing.requestCount
          : 0;

        if (
          requestCount >= MAX_REQUESTS_PER_HOUR
        ) {
          return false;
        }

        const values = {
          codeHash,

          attempts: 0,

          requestCount: requestCount + 1,

          windowStartedAt: sameWindow
            ? existing.windowStartedAt
            : now,

          expiresAt: new Date(
            now.getTime() + OTP_EXPIRY
          ),

          lastSentAt: now,

          verifiedAt: null,
        };

        await tx
          .insert(bookingVerificationCodes)
          .values({
            bookingId: booking.id,
            ...values,
          })
          .onConflictDoUpdate({
            target:
              bookingVerificationCodes.bookingId,

            set: values,
          });

        return true;
      });

    if (shouldSend) {
      await sendBookingVerificationEmail(
        booking.email,
        code
      );
    }

    return {
      success: true,
      message: genericMessage,
    };
  } catch (error) {
    console.error(
      "Booking verification request failed."
    );

    return {
      success: true,
      message: genericMessage,
    };
  }
}

// ─── VERIFY OTP ─────────────────────────────

export async function verifyBookingCodeAction(
  input: unknown
) {
  const invalidResponse = {
    success: false,
    error:
      "Invalid or expired verification code. Please request a new code if needed.",
  };

  try {
    if (!await allowRequest("otp-verify-ip", await requestIp(), 30, 900)) return invalidResponse;
    const parsed =
      verificationSchema.safeParse(input);

    if (!parsed.success) {
      return invalidResponse;
    }

    const booking = await findBooking(
      parsed.data.referenceCode,
      parsed.data.email
    );

    if (!booking) {
      return invalidResponse;
    }

    const token = randomBytes(32)
      .toString("hex");

    const tokenHash =
      hashBookingAccessToken(token);

    const verified =
      await db.transaction(async (tx) => {
        await tx.execute(
          sql`
            SELECT pg_advisory_xact_lock(
              hashtext('dhk-booking-verification'),
              hashtext(${booking.id})
            )
          `
        );

        const [record] = await tx
          .select()
          .from(bookingVerificationCodes)
          .where(
            eq(
              bookingVerificationCodes.bookingId,
              booking.id
            )
          )
          .for("update")
          .limit(1);

        if (
          !record ||
          record.verifiedAt ||
          record.expiresAt.getTime() <=
            Date.now() ||
          record.attempts >= MAX_ATTEMPTS
        ) {
          return false;
        }

        const submittedHash =
          hashBookingVerificationCode(
            booking.id,
            parsed.data.code
          );

        const expected = Buffer.from(
          record.codeHash,
          "hex"
        );

        const received = Buffer.from(
          submittedHash,
          "hex"
        );

        const matches =
          expected.length === received.length &&
          timingSafeEqual(expected, received);

        if (!matches) {
          await tx
            .update(bookingVerificationCodes)
            .set({
              attempts: record.attempts + 1,
            })
            .where(
              eq(
                bookingVerificationCodes.bookingId,
                booking.id
              )
            );

          return false;
        }

        // OTP can only be used once.

        await tx
          .update(bookingVerificationCodes)
          .set({
            verifiedAt: new Date(),
          })
          .where(
            eq(
              bookingVerificationCodes.bookingId,
              booking.id
            )
          );

        // Revoke older guest sessions
        // for this booking.

        await tx
          .delete(bookingAccessSessions)
          .where(
            eq(
              bookingAccessSessions.bookingId,
              booking.id
            )
          );

        await tx
          .insert(bookingAccessSessions)
          .values({
            bookingId: booking.id,

            tokenHash,

            expiresAt: new Date(
              Date.now() +
                BOOKING_ACCESS_DURATION * 1000
            ),
          });

        return true;
      });

    if (!verified) {
      return invalidResponse;
    }

    const cookieStore = await cookies();

    cookieStore.set(
      BOOKING_ACCESS_COOKIE,
      token,
      {
        httpOnly: true,

        secure:
          process.env.NODE_ENV === "production",

        sameSite: "lax",

        path: "/",

        maxAge: BOOKING_ACCESS_DURATION,
      }
    );

    return {
      success: true,
      message:
        "Booking verified successfully.",
    };
  } catch {
    return {
      success: false,
      error:
        "Unable to verify your booking. Please try again.",
    };
  }
}

// ─── REVOKE GUEST ACCESS ─────────────────────

export async function revokeBookingAccessAction() {
  const cookieStore = await cookies();

  const token = cookieStore.get(
    BOOKING_ACCESS_COOKIE
  )?.value;

  if (
    token &&
    /^[a-f0-9]{64}$/.test(token)
  ) {
    await db
      .delete(bookingAccessSessions)
      .where(
        eq(
          bookingAccessSessions.tokenHash,
          hashBookingAccessToken(token)
        )
      );
  }

  cookieStore.delete(BOOKING_ACCESS_COOKIE);

  return {
    success: true,
  };
}