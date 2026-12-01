
"use server";

import { db } from "@/db";

import {
  bookings,
  users,
  services,
  payments,
} from "@/db/schema";

import {
  eq,
  and,
  desc,
  sql,
} from "drizzle-orm";

import { alias } from "drizzle-orm/pg-core";
import { revalidatePath } from "next/cache";
import { validateSession } from "@/lib/auth";
import { cancelBookingAction } from "@/server/actions/cancellation";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { z } from "zod";

const engineer = alias(users, "booking_engineer");

const STUDIO_TIMEZONE =
  process.env.STUDIO_TIMEZONE || "UTC";

export async function getBookingsAction() {
  const { user } = await validateSession();

  if (user?.role !== "admin") {
    throw new Error("Unauthorized request.");
  }

  return await db
    .select({
      booking: bookings,

      customer: {
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        phone: users.phone,
      },

      service: {
        id: services.id,
        title: services.title,
        price: services.price,
      },

      engineer: {
        id: engineer.id,
        firstName: engineer.firstName,
        lastName: engineer.lastName,
      },
    })
    .from(bookings)
    .innerJoin(
      users,
      eq(bookings.customerId, users.id)
    )
    .innerJoin(
      services,
      eq(bookings.serviceId, services.id)
    )
    .leftJoin(
      engineer,
      eq(bookings.engineerId, engineer.id)
    )
    .orderBy(desc(bookings.createdAt));
}

function getSessionEnd(
  date: Date,
  timeSlot: string,
  durationMinutes: number
) {
  const match = timeSlot.trim().toUpperCase().match(
    /^(\d{1,2}):(\d{2})\s*(AM|PM)$/
  );

  if (!match) return null;

  const rawHour = Number(match[1]);
  const minute = Number(match[2]);

  if (
    rawHour < 1 ||
    rawHour > 12 ||
    minute > 59 ||
    durationMinutes <= 0
  ) {
    return null;
  }

  const hour =
    (rawHour % 12) +
    (match[3] === "PM" ? 12 : 0);

  const dateString = formatInTimeZone(
    date,
    "UTC",
    "yyyy-MM-dd"
  );

  const start = fromZonedTime(
    `${dateString}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`,
    STUDIO_TIMEZONE
  );

  if (Number.isNaN(start.getTime())) {
    return null;
  }

  return new Date(
    start.getTime() + durationMinutes * 60000
  );
}

export async function updateBookingStatusAction(
  bookingId: string,
  newStatus:
    | "pending"
    | "confirmed"
    | "cancelled"
    | "completed"
) {
  try {
    const { user } = await validateSession();

    if (user?.role !== "admin") {
      return {
        success: false,
        error: "Unauthorized request.",
      };
    }

    if (
      !z.string().uuid().safeParse(bookingId).success
    ) {
      return {
        success: false,
        error: "Invalid booking ID.",
      };
    }

    // Paid cancellations must use the
    // existing secure cancellation action.

    if (newStatus === "cancelled") {
      return await cancelBookingAction(bookingId);
    }

    // Stripe webhook controls confirmation.

    if (newStatus === "confirmed") {
      return {
        success: false,
        error:
          "Bookings are confirmed automatically after verified payment.",
      };
    }

    if (newStatus !== "completed") {
      return {
        success: false,
        error: "Invalid booking status transition.",
      };
    }

    const result = await db.transaction(
      async (tx) => {
        await tx.execute(
          sql`
            SELECT pg_advisory_xact_lock(
              hashtext('dhk-stripe-payment'),
              hashtext(${bookingId})
            )
          `
        );

        const [booking] = await tx
          .select()
          .from(bookings)
          .where(eq(bookings.id, bookingId))
          .for("update")
          .limit(1);

        if (!booking) {
          return {
            success: false,
            error: "Booking not found.",
          };
        }

        if (booking.status === "completed") {
          return {
            success: true,
            message: "Booking is already completed.",
          };
        }

        if (booking.status !== "confirmed") {
          return {
            success: false,
            error:
              "Only confirmed bookings can be completed.",
          };
        }

        if (!booking.durationMinutes) {
          return {
            success: false,
            error:
              "Legacy booking requires manual review.",
          };
        }

        const sessionEnd = getSessionEnd(
          booking.date,
          booking.timeSlot,
          booking.durationMinutes
        );

        if (
          !sessionEnd ||
          sessionEnd.getTime() > Date.now()
        ) {
          return {
            success: false,
            error:
              "The scheduled session has not ended.",
          };
        }

        const paidRecords = await tx
          .select()
          .from(payments)
          .where(
            and(
              eq(payments.bookingId, bookingId),
              eq(payments.status, "paid")
            )
          );

        const verifiedDeposit = paidRecords.reduce(
          (sum, payment) => sum + payment.amount,
          0
        );

        if (
          booking.depositPaid <= 0 ||
          verifiedDeposit !== booking.depositPaid
        ) {
          return {
            success: false,
            error:
              "Payment records require reconciliation.",
          };
        }

        await tx
          .update(bookings)
          .set({
            status: "completed",
          })
          .where(eq(bookings.id, bookingId));

        return {
          success: true,
          message: "Session marked as completed.",
        };
      }
    );

    if (result.success) {
      revalidatePath("/admin");
      revalidatePath("/admin/bookings");
      revalidatePath("/admin/reports");
      revalidatePath("/staff");
      revalidatePath("/staff/bookings");
      revalidatePath("/my-booking");
    }

    return result;
  } catch (error) {
    console.error(
      "Update booking status failed:",
      error
    );

    return {
      success: false,
      error: "Unable to update booking status.",
    };
  }
}
