
import "server-only";

import { db } from "@/db";
import { stripe } from "@/lib/stripe";

import {
  bookings,
  payments,
} from "@/db/schema";

import {
  eq,
  and,
  sql,
} from "drizzle-orm";

import type Stripe from "stripe";
import { notifyRecoveredBooking } from "@/lib/recovered-booking-notification";

type ReconciliationStatus =
  | "confirmed"
  | "expired"
  | "awaiting_payment"
  | "already_processed"
  | "manual_review"
  | "error";

type ReconciliationResult = {
  bookingId: string;
  status: ReconciliationStatus;
  message: string;
};

const EXPECTED_CURRENCY = "usd";

const DEPOSIT_PERCENT = 50;

function result(
  bookingId: string,
  status: ReconciliationStatus,
  message: string
): ReconciliationResult {
  return {
    bookingId,
    status,
    message,
  };
}

// ─── RECONCILE VERIFIED STRIPE SESSION ─────────

export async function reconcileStripeSession(
  session: Stripe.Checkout.Session,
  expectedBookingId: string
): Promise<ReconciliationResult> {
  const bookingId = expectedBookingId;

  if (
    session.metadata?.bookingId !== bookingId ||
    session.mode !== "payment" ||
    session.currency !== EXPECTED_CURRENCY
  ) {
    return result(
      bookingId,
      "manual_review",
      "Stripe session identity mismatch."
    );
  }

  return await db.transaction(async (tx) => {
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
      return result(
        bookingId,
        "manual_review",
        "Booking not found."
      );
    }

    if (
      session.client_reference_id !==
      booking.referenceCode
    ) {
      return result(
        bookingId,
        "manual_review",
        "Booking reference mismatch."
      );
    }

    const expectedDeposit = Math.round(
      booking.totalPrice *
      DEPOSIT_PERCENT / 100
    );

    if (
      expectedDeposit <= 0 ||
      session.amount_total !== expectedDeposit
    ) {
      return result(
        bookingId,
        "manual_review",
        "Stripe payment amount mismatch."
      );
    }

    const bookingPayments = await tx
      .select()
      .from(payments)
      .where(
        eq(payments.bookingId, bookingId)
      );

    const matchingPayments =
      bookingPayments.filter(
        (payment) =>
          payment.stripeSessionId === session.id
      );

    if (matchingPayments.length > 1) {
      return result(
        bookingId,
        "manual_review",
        "Duplicate payment records detected."
      );
    }

    const existingPayment =
      matchingPayments[0];

    const conflictingPayments =
      bookingPayments.filter(
        (payment) =>
          payment.stripeSessionId !== session.id
      );

    if (conflictingPayments.length > 0) {
      return result(
        bookingId,
        "manual_review",
        "Multiple payment sessions require review."
      );
    }

    if (
      existingPayment &&
      existingPayment.amount !== expectedDeposit
    ) {
      return result(
        bookingId,
        "manual_review",
        "Stored payment amount mismatch."
      );
    }

    // ─── PAID SESSION ─────────────────────────

    if (session.payment_status === "paid") {
      if (
        existingPayment?.status === "refunded"
      ) {
        return result(
          bookingId,
          "manual_review",
          "Payment was previously refunded."
        );
      }

      if (
        (
          booking.status === "confirmed" ||
          booking.status === "completed"
        ) &&
        existingPayment?.status === "paid" &&
        booking.depositPaid === expectedDeposit
      ) {
        return result(
          bookingId,
          "already_processed",
          "Payment is already recorded."
        );
      }

      if (
        booking.status !== "pending" ||
        booking.depositPaid !== 0
      ) {
        return result(
          bookingId,
          "manual_review",
          "Paid session has an unexpected booking state."
        );
      }

      if (existingPayment) {
        await tx
          .update(payments)
          .set({
            status: "paid",
          })
          .where(
            eq(payments.id, existingPayment.id)
          );
      } else {
        await tx
          .insert(payments)
          .values({
            bookingId,

            stripeSessionId: session.id,

            amount: expectedDeposit,

            status: "paid",
          });
      }

      await tx
        .update(bookings)
        .set({
          status: "confirmed",

          depositPaid: expectedDeposit,
        })
        .where(
          eq(bookings.id, bookingId)
        );

      return result(
        bookingId,
        "confirmed",
        "Stripe payment recovered successfully."
      );
    }

    // ─── EXPIRED UNPAID SESSION ────────────────

    if (
      session.status === "expired" &&
      session.payment_status === "unpaid"
    ) {
      if (
        booking.status === "cancelled" &&
        booking.depositPaid === 0
      ) {
        return result(
          bookingId,
          "already_processed",
          "Booking is already cancelled."
        );
      }

      if (
        booking.status !== "pending" ||
        booking.depositPaid !== 0 ||
        bookingPayments.some(
          (payment) =>
            payment.status === "paid" ||
            payment.status === "refunded"
        )
      ) {
        return result(
          bookingId,
          "manual_review",
          "Expired checkout has conflicting payment records."
        );
      }

      if (existingPayment) {
        await tx
          .update(payments)
          .set({
            status: "failed",
          })
          .where(
            and(
              eq(
                payments.id,
                existingPayment.id
              ),

              eq(payments.status, "pending")
            )
          );
      } else {
        await tx
          .insert(payments)
          .values({
            bookingId,

            stripeSessionId: session.id,

            amount: expectedDeposit,

            status: "failed",
          });
      }

      await tx
        .update(bookings)
        .set({
          status: "cancelled",
        })
        .where(
          eq(bookings.id, bookingId)
        );

      return result(
        bookingId,
        "expired",
        "Expired booking cancelled and slot released."
      );
    }

    // Persist a recovered open session so later runs can retrieve it directly.
    if (!existingPayment && booking.status === "pending" && booking.depositPaid === 0) {
      await tx.insert(payments).values({
        bookingId,
        stripeSessionId: session.id,
        amount: expectedDeposit,
        status: "pending",
      });
    }

    // Open or asynchronous unpaid sessions
    // must remain pending.

    return result(
      bookingId,
      "awaiting_payment",
      "Stripe payment is not finalized."
    );
  });
}

// ─── RECONCILE ONE PENDING BOOKING ──────────────

export async function reconcilePendingBooking(
  bookingId: string
): Promise<ReconciliationResult> {
  try {
    const [booking] = await db
      .select()
      .from(bookings)
      .where(
        eq(bookings.id, bookingId)
      )
      .limit(1);

    if (!booking) {
      return result(
        bookingId,
        "manual_review",
        "Booking not found."
      );
    }

    if (booking.status !== "pending") {
      return result(
        bookingId,
        "already_processed",
        "Booking is no longer pending."
      );
    }

    const records = await db
      .select()
      .from(payments)
      .where(
        eq(payments.bookingId, bookingId)
      );

    if (records.length > 1 || (records.length === 1 && !records[0].stripeSessionId)) {
      return result(bookingId, "manual_review", "Ambiguous stored payment records.");
    }

    let session: Stripe.Checkout.Session;
    if (records.length === 1) {
      session = await stripe.checkout.sessions.retrieve(records[0].stripeSessionId!);
    } else {
      // Search only the plausible creation window. Never infer cancellation
      // from a missing result or create another checkout during recovery.
      const created = Math.floor(new Date(booking.createdAt).getTime() / 1000);
      const matches: Stripe.Checkout.Session[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 3; page++) {
        const response = await stripe.checkout.sessions.list({
          created: { gte: created - 300, lte: created + 3600 },
          limit: 100,
          ...(cursor ? { starting_after: cursor } : {}),
        });
        matches.push(...response.data.filter(item =>
          item.metadata?.bookingId === bookingId ||
          item.client_reference_id === booking.referenceCode
        ));
        if (!response.has_more) break;
        if (page === 2 || !response.data.length) {
          return result(bookingId, "manual_review", "Stripe search incomplete; reservation retained.");
        }
        cursor = response.data[response.data.length - 1].id;
      }
      if (matches.length !== 1) {
        return result(bookingId, "manual_review", "No unique Stripe session found; reservation retained.");
      }
      session = await stripe.checkout.sessions.retrieve(matches[0].id);
    }

    const outcome = await reconcileStripeSession(session, bookingId);
    if (outcome.status === "confirmed") {
      try {
        await notifyRecoveredBooking(bookingId);
      } catch {
        console.error("Recovered booking notification failed:", bookingId);
      }
    }
    return outcome;
  } catch (error) {
    console.error(
      "Pending booking reconciliation failed:",
      bookingId,
      error
    );

    return result(
      bookingId,
      "error",
      "Unable to verify Stripe payment."
    );
  }
}

// ─── BATCH RECONCILIATION ──────────────────────

export async function reconcilePendingBookings(
  limit = 50
) {
  const startedAt = Date.now();
  const safeLimit = Math.max(
    1,
    Math.min(100, Math.floor(limit))
  );

  const pendingBookings = await db
    .select({
      id: bookings.id,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.status, "pending"),

        sql`${bookings.createdAt} <=
          NOW() - INTERVAL '35 minutes'`,

        sql`EXISTS (
          SELECT 1
          FROM ${payments}
          WHERE ${payments.bookingId} =
            ${bookings.id}
          AND ${payments.stripeSessionId}
            IS NOT NULL
        )`
      )
    )
    .orderBy(sql`random()`)
    .limit(safeLimit);

  // Separate bounded orphan queue so known sessions cannot crowd it out.
  const orphanBookings = await db.select({ id: bookings.id })
    .from(bookings)
    .where(and(
      eq(bookings.status, "pending"),
      sql`${bookings.createdAt} <= NOW() - INTERVAL '35 minutes'`,
      sql`NOT EXISTS (SELECT 1 FROM ${payments} WHERE ${payments.bookingId} = ${bookings.id} AND ${payments.stripeSessionId} IS NOT NULL)`
    ))
    .orderBy(sql`random()`)
    .limit(2);

  const results: ReconciliationResult[] = [];

  for (const booking of [...orphanBookings, ...pendingBookings]) {
    if (Date.now() - startedAt > 40000) break;
    results.push(
      await reconcilePendingBooking(
        booking.id
      )
    );
  }

  return {
    processed: results.length,

    confirmed: results.filter(
      (item) => item.status === "confirmed"
    ).length,

    expired: results.filter(
      (item) => item.status === "expired"
    ).length,

    awaitingPayment: results.filter(
      (item) =>
        item.status === "awaiting_payment"
    ).length,

    alreadyProcessed: results.filter(
      (item) =>
        item.status === "already_processed"
    ).length,

    manualReview: results.filter(
      (item) =>
        item.status === "manual_review"
    ).length,

    errors: results.filter(
      (item) => item.status === "error"
    ).length,

    results,
  };
}
