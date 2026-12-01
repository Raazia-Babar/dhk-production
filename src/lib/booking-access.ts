import "server-only";

import { db } from "@/db";

import {
  bookings,
  bookingAccessSessions,
} from "@/db/schema";

import {
  eq,
  and,
  gt,
} from "drizzle-orm";

import {
  createHash,
  createHmac,
} from "node:crypto";

import { cookies } from "next/headers";
import { validateSession } from "@/lib/auth";

export const BOOKING_ACCESS_COOKIE =
  "dhk_booking_access";

export const BOOKING_ACCESS_DURATION =
  30 * 60;

export function hashBookingAccessToken(
  token: string
) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

export function hashBookingVerificationCode(
  bookingId: string,
  code: string
) {
  const secret =
    process.env.BOOKING_VERIFICATION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "Booking verification secret is not configured."
    );
  }

  return createHmac("sha256", secret)
    .update(`${bookingId}:${code}`)
    .digest("hex");
}

export async function authorizeBookingAccess(
  bookingId: string
) {
  const [booking] = await db
    .select({
      id: bookings.id,
      customerId: bookings.customerId,
    })
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1);

  if (!booking) {
    return {
      authorized: false,
    };
  }

  const { user } = await validateSession();

  if (
    user &&
    (
      user.role === "admin" ||
      user.id === booking.customerId
    )
  ) {
    return {
      authorized: true,
      method: "account" as const,
      bookingId: booking.id,
    };
  }

  const cookieStore = await cookies();

  const token = cookieStore.get(
    BOOKING_ACCESS_COOKIE
  )?.value;

  if (
    !token ||
    !/^[a-f0-9]{64}$/.test(token)
  ) {
    return {
      authorized: false,
    };
  }

  const [accessSession] = await db
    .select({
      id: bookingAccessSessions.id,
    })
    .from(bookingAccessSessions)
    .where(
      and(
        eq(
          bookingAccessSessions.bookingId,
          bookingId
        ),

        eq(
          bookingAccessSessions.tokenHash,
          hashBookingAccessToken(token)
        ),

        gt(
          bookingAccessSessions.expiresAt,
          new Date()
        )
      )
    )
    .limit(1);

  if (!accessSession) {
    return {
      authorized: false,
    };
  }

  return {
    authorized: true,
    method: "guest" as const,
    bookingId: booking.id,
  };
}