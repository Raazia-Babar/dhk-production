import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { reconcileStripeRefund } from "@/lib/refund-reconciliation";

import { stripe } from "@/lib/stripe";
import { db } from "@/db";

import {
  bookings,
  payments,
  users,
  services,
} from "@/db/schema";

import { eq, and, sql } from "drizzle-orm";

import {
  sendBookingConfirmationEmail,
} from "@/lib/email";

import { sendSMS } from "@/lib/sms";

// ─── PAYMENT CONFIGURATION ─────────────────────

const DEPOSIT_PERCENT = 50;

const EXPECTED_CURRENCY = "usd";

// ─── WEBHOOK HANDLER ───────────────────────────

export async function POST(req: Request) {
  const body = await req.text();

  const signature = req.headers.get(
    "stripe-signature"
  );

  const webhookSecret =
    process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error(
      "Stripe webhook secret is missing."
    );

    return NextResponse.json(
      {
        error: "Webhook configuration error.",
      },
      { status: 500 }
    );
  }

  if (!signature) {
    return NextResponse.json(
      {
        error: "Missing Stripe signature.",
      },
      { status: 400 }
    );
  }

  // ─── VERIFY STRIPE SIGNATURE ─────────────────

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      webhookSecret
    );
  } catch (error) {
    console.error(
      "Stripe signature verification failed:",
      error
    );

    return NextResponse.json(
      {
        error: "Invalid webhook signature.",
      },
      { status: 400 }
    );
  }

  console.log(
    "Stripe webhook received:",
    event.type,
    event.id
  );

  try {
    // Reconcile verified Stripe refund events.
    if (
      event.type === "refund.created" ||
      event.type === "refund.updated" ||
      event.type === "refund.failed"
    ) {
      const refund = event.data.object;
      const result = await reconcileStripeRefund(refund.id);

      if (!result.success) {
        console.warn("Refund requires review:", refund.id, result.status, result.message);
      }

      if (result.status === "refunded" || result.status === "already_processed") {
        for (const path of ["/booking", "/my-booking", "/admin", "/admin/bookings", "/admin/reports", "/staff", "/staff/bookings"]) {
          revalidatePath(path);
        }
      }

      return NextResponse.json({ received: true, refundStatus: result.status });
    }

    // ─── SUCCESSFUL CHECKOUT ──────────────────

    if (
      event.type ===
        "checkout.session.completed" ||
      event.type ===
        "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object;

      // Do not confirm unpaid sessions.

      if (session.payment_status !== "paid") {
        return NextResponse.json({
          received: true,
          message: "Awaiting payment.",
        });
      }

      const bookingId =
        session.metadata?.bookingId;

      const amountPaid =
        session.amount_total;

      if (!bookingId) {
        console.error(
          "Booking ID missing from Stripe metadata:",
          session.id
        );

        return NextResponse.json(
          {
            error: "Missing booking metadata.",
          },
          { status: 400 }
        );
      }

      if (
        typeof amountPaid !== "number" ||
        !Number.isInteger(amountPaid) ||
        amountPaid <= 0 ||
        session.currency !== EXPECTED_CURRENCY ||
        session.mode !== "payment"
      ) {
        console.error(
          "Invalid Stripe payment details:",
          session.id
        );

        return NextResponse.json(
          {
            error: "Invalid payment details.",
          },
          { status: 400 }
        );
      }

      // ─── DATABASE TRANSACTION ───────────────

      const result = await db.transaction(
        async (tx) => {
          // Prevent concurrent webhook processing
          // for the same booking.

          await tx.execute(
            sql`
              SELECT pg_advisory_xact_lock(
                hashtext('dhk-stripe-payment'),
                hashtext(${bookingId})
              )
            `
          );

          // Check whether this payment has
          // already been processed.

          const [existingPayment] = await tx
            .select()
            .from(payments)
            .where(
              eq(
                payments.stripeSessionId,
                session.id
              )
            )
            .limit(1);

          if (existingPayment) {
            if (
              existingPayment.bookingId !==
              bookingId
            ) {
              throw new Error(
                "PAYMENT_BOOKING_MISMATCH"
              );
            }

            if (
              existingPayment.status === "paid"
            ) {
              return {
                status: "duplicate" as const,
              };
            }

            if (
              existingPayment.status ===
              "refunded"
            ) {
              throw new Error(
                "PAYMENT_ALREADY_REFUNDED"
              );
            }
          }

          // Find and lock the booking.

          const [booking] = await tx
            .select()
            .from(bookings)
            .where(
              eq(bookings.id, bookingId)
            )
            .for("update")
            .limit(1);

          if (!booking) {
            throw new Error(
              "BOOKING_NOT_FOUND"
            );
          }

          // Validate reference if provided.

          const metadataReference =
            session.metadata?.referenceCode;

          if (
            metadataReference &&
            metadataReference !==
              booking.referenceCode
          ) {
            throw new Error(
              "BOOKING_REFERENCE_MISMATCH"
            );
          }

          // Calculate expected deposit
          // directly from database pricing.

          const expectedDeposit = Math.round(
            booking.totalPrice *
              (DEPOSIT_PERCENT / 100)
          );

          if (
            amountPaid !== expectedDeposit
          ) {
            console.error(
              "Payment amount mismatch:",
              {
                bookingId,
                expectedDeposit,
                amountPaid,
              }
            );

            throw new Error(
              "PAYMENT_AMOUNT_MISMATCH"
            );
          }

          // Validate deposit metadata when present.

          const metadataDeposit =
            session.metadata?.depositAmount;

          if (
            metadataDeposit !== undefined &&
            Number(metadataDeposit) !==
              expectedDeposit
          ) {
            throw new Error(
              "DEPOSIT_METADATA_MISMATCH"
            );
          }

          // Prevent cancelled or completed
          // bookings from being reactivated.

          if (
            booking.status === "cancelled" ||
            booking.status === "completed"
          ) {
            throw new Error(
              "BOOKING_NOT_PAYABLE"
            );
          }

          // Prevent a second checkout from
          // confirming an already paid booking.

          if (
            booking.status === "confirmed" ||
            booking.depositPaid > 0
          ) {
            throw new Error(
              "BOOKING_ALREADY_PAID"
            );
          }

          // ─── SAVE PAYMENT ──────────────────

          if (existingPayment) {
            await tx
              .update(payments)
              .set({
                amount: amountPaid,
                status: "paid",
              })
              .where(
                eq(
                  payments.id,
                  existingPayment.id
                )
              );
          } else {
            await tx.insert(payments).values({
              bookingId,

              stripeSessionId: session.id,

              amount: amountPaid,

              status: "paid",
            });
          }

          // ─── CONFIRM BOOKING ───────────────

          await tx
            .update(bookings)
            .set({
              status: "confirmed",

              depositPaid: amountPaid,
            })
            .where(
              eq(bookings.id, bookingId)
            );

          return {
            status: "confirmed" as const,
          };
        }
      );

      // Duplicate webhook events should not
      // resend confirmation notifications.

      if (result.status === "duplicate") {
        return NextResponse.json({
          received: true,

          message:
            "Payment already processed.",
        });
      }

      // ─── SEND CONFIRMATION NOTIFICATIONS ────

      // Notifications run after the transaction.
      // Email or SMS failure must not roll back
      // a successful payment.

      try {
        const [bookingData] = await db
          .select({
            booking: bookings,

            customer: {
              firstName: users.firstName,

              email: users.email,

              phone: users.phone,
            },

            service: {
              title: services.title,
            },
          })
          .from(bookings)
          .innerJoin(
            users,
            eq(
              bookings.customerId,
              users.id
            )
          )
          .innerJoin(
            services,
            eq(
              bookings.serviceId,
              services.id
            )
          )
          .where(
            eq(bookings.id, bookingId)
          )
          .limit(1);

        if (bookingData) {
          const {
            booking,
            customer,
            service,
          } = bookingData;

          const formattedDate =
            booking.date.toLocaleDateString(
              "en-US",
              {
                timeZone: "UTC",
              }
            );

          // Send confirmation email.

          try {
            await sendBookingConfirmationEmail(
              customer.email,

              customer.firstName,

              booking.referenceCode,

              service.title,

              formattedDate,

              booking.timeSlot,

              amountPaid
            );

            console.log(
              "Booking confirmation email sent:",
              booking.referenceCode
            );
          } catch (emailError) {
            console.error(
              "Booking confirmation email failed:",
              emailError
            );
          }

          // Send confirmation SMS.

          if (customer.phone) {
            try {
              const duration =
                booking.durationMinutes
                  ? ` Duration: ${
                      booking.durationMinutes / 60
                    } hour(s).`
                  : "";

              const smsMessage =
                `DHK Productions: Booking Confirmed! ` +
                `Ref: ${booking.referenceCode}. ` +
                `Date: ${formattedDate} ` +
                `at ${booking.timeSlot}.` +
                duration +
                ` See you there!`;

              await sendSMS(
                customer.phone,
                smsMessage
              );

              console.log(
                "Booking confirmation SMS sent:",
                booking.referenceCode
              );
            } catch (smsError) {
              console.error(
                "Booking confirmation SMS failed:",
                smsError
              );
            }
          }
        }
      } catch (notificationError) {
        console.error(
          "Unable to send booking notifications:",
          notificationError
        );
      }

      return NextResponse.json({
        received: true,

        message:
          "Payment recorded and booking confirmed.",
      });
    }

    // ─── EXPIRED CHECKOUT SESSION ──────────────

    if (
      event.type ===
      "checkout.session.expired"
    ) {
      const session = event.data.object;

      const bookingId =
        session.metadata?.bookingId;

      if (!bookingId) {
        return NextResponse.json({
          received: true,

          message:
            "No associated booking.",
        });
      }

      await db.transaction(async (tx) => {
        // Use the same lock as successful
        // payment processing.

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
          .where(
            eq(bookings.id, bookingId)
          )
          .for("update")
          .limit(1);

        if (!booking) return;

        // Never cancel a paid booking.

        if (
          booking.status !== "pending" ||
          booking.depositPaid > 0 ||
          session.payment_status === "paid"
        ) {
          return;
        }

        const [paidPayment] = await tx
          .select()
          .from(payments)
          .where(
            and(
              eq(
                payments.bookingId,
                bookingId
              ),
              eq(payments.status, "paid")
            )
          )
          .limit(1);

        if (paidPayment) return;

        // Release the unpaid reservation.

        await tx
          .update(bookings)
          .set({
            status: "cancelled",
          })
          .where(
            and(
              eq(bookings.id, bookingId),

              eq(bookings.status, "pending"),

              eq(bookings.depositPaid, 0)
            )
          );

        // Mark any existing pending payment
        // record as failed.

        await tx
          .update(payments)
          .set({
            status: "failed",
          })
          .where(
            and(
              eq(
                payments.bookingId,
                bookingId
              ),

              eq(
                payments.stripeSessionId,
                session.id
              ),

              eq(payments.status, "pending")
            )
          );
      });

      return NextResponse.json({
        received: true,

        message:
          "Expired checkout processed.",
      });
    }

    // ─── ASYNCHRONOUS PAYMENT FAILURE ──────────

    if (
      event.type ===
      "checkout.session.async_payment_failed"
    ) {
      const session = event.data.object;

      console.error(
        "Asynchronous Stripe payment failed:",
        session.id,
        session.metadata?.bookingId
      );

      // Keep the booking pending for
      // payment reconciliation.
      // Do not confirm a failed payment.

      return NextResponse.json({
        received: true,

        message:
          "Payment failure recorded in logs.",
      });
    }

    // ─── OTHER STRIPE EVENTS ───────────────────

    return NextResponse.json({
      received: true,
    });
  } catch (error) {
    console.error(
      "Stripe webhook processing failed:",
      event.id,
      error
    );

    // Return a non-success response so Stripe
    // can retry failed webhook processing.

    return NextResponse.json(
      {
        error: "Webhook processing failed.",
      },
      { status: 500 }
    );
  }
}
