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

type RefundResult = {
  success: boolean;
  status:
    | "refunded"
    | "pending"
    | "failed"
    | "already_processed"
    | "manual_review";
  message: string;
};

export async function reconcileStripeRefund(
  refundId: string
): Promise<RefundResult> {
  // Retrieve current refund state directly
  // from Stripe rather than trusting old events.

  const refund =
    await stripe.refunds.retrieve(refundId);

  const bookingId =
    refund.metadata?.bookingId;

  if (!bookingId) {
    return {
      success: false,
      status: "manual_review",
      message:
        "Refund has no associated booking metadata.",
    };
  }

  if (
    refund.status === "pending" ||
    refund.status === "requires_action"
  ) {
    return {
      success: true,
      status: "pending",
      message: "Refund is still processing.",
    };
  }

  if (
    refund.status === "failed" ||
    refund.status === "canceled"
  ) {
    return {
      success: false,
      status: "failed",
      message:
        "Stripe refund did not complete.",
    };
  }

  if (
    refund.status !== "succeeded" ||
    refund.currency !== "usd"
  ) {
    return {
      success: false,
      status: "manual_review",
      message:
        "Unexpected refund status or currency.",
    };
  }

  const refundPaymentIntent =
    typeof refund.payment_intent === "string"
      ? refund.payment_intent
      : refund.payment_intent?.id;

  if (!refundPaymentIntent) {
    return {
      success: false,
      status: "manual_review",
      message:
        "Refund payment intent is missing.",
    };
  }

  return await db.transaction(async (tx) => {
    // Use the same lock as cancellation
    // and payment confirmation.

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
        status: "manual_review",
        message: "Booking not found.",
      };
    }

    if (
      refund.metadata?.referenceCode &&
      refund.metadata.referenceCode !==
        booking.referenceCode
    ) {
      return {
        success: false,
        status: "manual_review",
        message: "Booking reference mismatch.",
      };
    }

    const paymentRecords = await tx
      .select()
      .from(payments)
      .where(
        eq(payments.bookingId, bookingId)
      );

    if (
      paymentRecords.length !== 1
    ) {
      return {
        success: false,
        status: "manual_review",
        message:
          "Booking payment records require review.",
      };
    }

    const payment = paymentRecords[0];

    if (!payment.stripeSessionId) {
      return {
        success: false,
        status: "manual_review",
        message: "Stripe session is missing.",
      };
    }

    const session =
      await stripe.checkout.sessions.retrieve(
        payment.stripeSessionId
      );

    const sessionPaymentIntent =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id;

    // Verify refund belongs to the exact
    // payment associated with this booking.

    if (
      sessionPaymentIntent !==
        refundPaymentIntent ||
      session.metadata?.bookingId !==
        bookingId ||
      session.mode !== "payment" ||
      session.currency !== "usd" ||
      session.payment_status !== "paid" ||
      session.amount_total !== payment.amount
    ) {
      return {
        success: false,
        status: "manual_review",
        message:
          "Refund does not match the booking payment.",
      };
    }

    // Only full deposit refunds are
    // automatically reconciled.

    if (
      refund.amount !== payment.amount ||
      payment.amount !== booking.depositPaid ||
      payment.amount <= 0
    ) {
      return {
        success: false,
        status: "manual_review",
        message:
          "Partial or mismatched refund requires manual review.",
      };
    }

    // Duplicate webhook delivery protection.

    if (
      booking.status === "cancelled" &&
      payment.status === "refunded"
    ) {
      return {
        success: true,
        status: "already_processed",
        message:
          "Refund is already reconciled.",
      };
    }

    if (
      booking.status !== "confirmed" &&
      booking.status !== "cancelled"
    ) {
      return {
        success: false,
        status: "manual_review",
        message:
          "Booking status requires manual review.",
      };
    }

    if (
      payment.status !== "paid" &&
      payment.status !== "refunded"
    ) {
      return {
        success: false,
        status: "manual_review",
        message:
          "Payment status requires manual review.",
      };
    }

    await tx
      .update(payments)
      .set({
        status: "refunded",
      })
      .where(eq(payments.id, payment.id));

    await tx
      .update(bookings)
      .set({
        status: "cancelled",
      })
      .where(eq(bookings.id, bookingId));

    return {
      success: true,
      status: "refunded",
      message:
        "Refund reconciled successfully.",
    };
  });
}

// ─── RECOVER MISSED REFUND WEBHOOKS ───────────

export async function reconcileBookingRefund(
  bookingId: string
): Promise<RefundResult> {
  const records = await db
    .select()
    .from(payments)
    .where(
      and(
        eq(payments.bookingId, bookingId),
        eq(payments.status, "paid")
      )
    );

  if (
    records.length !== 1 ||
    !records[0].stripeSessionId
  ) {
    return {
      success: false,
      status: "manual_review",
      message:
        "Unable to identify booking payment.",
    };
  }

  const session =
    await stripe.checkout.sessions.retrieve(
      records[0].stripeSessionId!
    );

  const paymentIntent =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;

  if (!paymentIntent) {
    return {
      success: false,
      status: "manual_review",
      message:
        "Payment intent is unavailable.",
    };
  }

  const refunds = await stripe.refunds.list({
    payment_intent: paymentIntent,
    limit: 100,
  });

  const matchingRefunds =
    refunds.data.filter(
      (refund) =>
        refund.metadata?.bookingId ===
        bookingId
    );

  if (
    refunds.has_more ||
    matchingRefunds.length !== 1
  ) {
    return {
      success: false,
      status: "manual_review",
      message:
        "Missing or multiple refunds require review.",
    };
  }

  return await reconcileStripeRefund(
    matchingRefunds[0].id
  );
}