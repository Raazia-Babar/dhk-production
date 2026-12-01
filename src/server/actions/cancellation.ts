
"use server";

import { db } from "@/db";
import { bookings, payments } from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { stripe } from "@/lib/stripe";
import { revalidatePath } from "next/cache";
import { authorizeBookingAccess } from "@/lib/booking-access";
import { fromZonedTime, formatInTimeZone } from "date-fns-tz";
import { z } from "zod";

const STUDIO_TIMEZONE =
  process.env.STUDIO_TIMEZONE || "UTC";

const CANCELLATION_NOTICE_HOURS = 48;

function getSessionDateTime(
  date: Date,
  timeSlot: string
): Date | null {
  const value = timeSlot.trim().toUpperCase();

  const twelveHour = value.match(
    /^(\d{1,2}):(\d{2})\s*(AM|PM)$/
  );

  const twentyFourHour = value.match(
    /^(\d{1,2}):(\d{2})$/
  );

  let hours: number;
  let minutes: number;

  if (twelveHour) {
    hours = Number(twelveHour[1]);
    minutes = Number(twelveHour[2]);

    if (
      hours < 1 ||
      hours > 12 ||
      minutes > 59
    ) {
      return null;
    }

    hours =
      (hours % 12) +
      (twelveHour[3] === "PM" ? 12 : 0);
  } else if (twentyFourHour) {
    hours = Number(twentyFourHour[1]);
    minutes = Number(twentyFourHour[2]);

    if (hours > 23 || minutes > 59) {
      return null;
    }
  } else {
    return null;
  }

  const dateString = formatInTimeZone(
    date,
    "UTC",
    "yyyy-MM-dd"
  );

  const timeString =
    `${String(hours).padStart(2, "0")}:` +
    `${String(minutes).padStart(2, "0")}:00`;

  const sessionDateTime = fromZonedTime(
    `${dateString}T${timeString}`,
    STUDIO_TIMEZONE
  );

  return Number.isNaN(sessionDateTime.getTime())
    ? null
    : sessionDateTime;
}

export async function cancelBookingAction(
  bookingId: string
) {
  try {
    // Validate booking ID.

    if (
      !z.string().uuid().safeParse(bookingId)
        .success
    ) {
      return {
        success: false,
        error: "Invalid booking ID.",
      };
    }

    // Authenticate current user.

    if (!(await authorizeBookingAccess(bookingId)).authorized) {
      return { success: false, error: "Verify your booking to continue." };
    }

    const result = await db.transaction(
      async (tx) => {
        // Same lock used by Stripe webhook.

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

        // Only owner or admin can cancel.

        if (
          !(await authorizeBookingAccess(bookingId)).authorized
        ) {
          return {
            success: false,
            error: "Booking not found.",
          };
        }

        // Idempotent cancellation.

        if (booking.status === "cancelled") {
          return {
            success: true,
            message:
              "Booking is already cancelled.",
          };
        }

        // Pending Stripe sessions require
        // separate reconciliation.

        if (booking.status === "pending") {
          return {
            success: false,
            error:
              "This booking is awaiting payment. Please contact the studio.",
          };
        }

        if (booking.status !== "confirmed") {
          return {
            success: false,
            error:
              "Only confirmed bookings can be cancelled.",
          };
        }

        // Calculate actual session date and time.

        const sessionDateTime =
          getSessionDateTime(
            booking.date,
            booking.timeSlot
          );

        if (!sessionDateTime) {
          return {
            success: false,
            error:
              "Invalid session date or time. Please contact the studio.",
          };
        }

        const hoursUntilSession =
          (
            sessionDateTime.getTime() -
            Date.now()
          ) /
          (1000 * 60 * 60);

        if (
          hoursUntilSession <
          CANCELLATION_NOTICE_HOURS
        ) {
          return {
            success: false,
            error:
              "Cancellations must be made at least 48 hours in advance.",
          };
        }

        // Retrieve payment records.

        const bookingPayments = await tx
          .select()
          .from(payments)
          .where(
            eq(payments.bookingId, bookingId)
          );

        const paidPayments =
          bookingPayments.filter(
            (payment) =>
              payment.status === "paid"
          );

        // Unexpected payment states require
        // manual reconciliation.

        if (
          bookingPayments.some(
            (payment) =>
              payment.status === "pending"
          ) ||
          paidPayments.length > 1
        ) {
          return {
            success: false,
            error:
              "This booking requires payment reconciliation. Please contact the studio.",
          };
        }

        if (
          booking.depositPaid > 0 &&
          paidPayments.length !== 1
        ) {
          return {
            success: false,
            error:
              "Unable to verify your deposit. Please contact the studio.",
          };
        }

        const payment = paidPayments[0];

        if (payment) {
          if (
            !payment.stripeSessionId ||
            payment.amount !== booking.depositPaid
          ) {
            return {
              success: false,
              error:
                "Payment details could not be verified.",
            };
          }

          // Retrieve actual Stripe session.

          const session =
            await stripe.checkout.sessions.retrieve(
              payment.stripeSessionId
            );

          if (
            session.metadata?.bookingId !==
              bookingId ||
            session.payment_status !== "paid" ||
            session.amount_total !== payment.amount ||
            session.currency !== "usd"
          ) {
            return {
              success: false,
              error:
                "Stripe payment verification failed. Please contact the studio.",
            };
          }

          const paymentIntentId =
            typeof session.payment_intent ===
            "string"
              ? session.payment_intent
              : session.payment_intent?.id;

          if (!paymentIntentId) {
            return {
              success: false,
              error:
                "Payment reference is unavailable.",
            };
          }

          // Refund the verified deposit.
          // Idempotency prevents duplicate refunds.

          const refund =
            await stripe.refunds.create(
              {
                payment_intent:
                  paymentIntentId,

                amount: payment.amount,

                metadata: {
                  bookingId,
                  referenceCode:
                    booking.referenceCode,
                },
              },
              {
                idempotencyKey:
                  `dhk-cancel-${payment.id}`,
              }
            );

          // Do not mark a pending or failed
          // refund as successfully refunded.

          if (refund.status !== "succeeded") {
            return {
              success: false,
              error:
                "Your refund requires further processing. Please contact the studio before retrying.",
            };
          }

          await tx
            .update(payments)
            .set({
              status: "refunded",
            })
            .where(
              and(
                eq(payments.id, payment.id),
                eq(payments.status, "paid")
              )
            );
        }

        // Cancel booking and release time slot.

        await tx
          .update(bookings)
          .set({
            status: "cancelled",
          })
          .where(
            eq(bookings.id, bookingId)
          );

        return {
          success: true,
          message:
            "Booking cancelled successfully.",
        };
      }
    );

    if (result.success) {
      revalidatePath("/my-booking");
      revalidatePath("/admin/bookings");
      revalidatePath("/staff/bookings");
      revalidatePath("/booking");
    }

    return result;
  } catch (error) {
    console.error(
      "Booking cancellation failed:",
      error
    );

    return {
      success: false,
      error:
        "Unable to complete cancellation. Please contact the studio before retrying.",
    };
  }
}