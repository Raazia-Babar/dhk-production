import { Suspense } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";

import {
  CheckCircle2,
  Clock3,
  AlertCircle,
  Loader2,
  CalendarDays,
  Receipt,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";

import { stripe } from "@/lib/stripe";
import { db } from "@/db";

import {
  bookings,
  payments,
  services,
} from "@/db/schema";

import { eq, and } from "drizzle-orm";

// ─── TYPES ─────────────────────────────────────

type PageProps = {
  searchParams: Promise<{
    session_id?: string | string[];
  }>;
};

type PaymentResult =
  | {
      status: "confirmed";

      referenceCode: string;

      serviceTitle: string;

      date: string;

      timeSlot: string;

      durationMinutes: number | null;

      totalPrice: number;

      depositPaid: number;

      remainingBalance: number;
    }
  | {
      status:
        | "processing"
        | "unpaid"
        | "invalid"
        | "review"
        | "error";
    };

// ─── FORMAT PRICE ──────────────────────────────

function formatPrice(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount / 100);
}

// ─── VERIFY STRIPE PAYMENT ─────────────────────

async function verifyPayment(
  sessionId: string
): Promise<PaymentResult> {
  try {
    if (
      !sessionId.startsWith("cs_") ||
      sessionId.length > 255
    ) {
      return {
        status: "invalid",
      };
    }

    // Retrieve the actual Checkout Session
    // directly from Stripe.

    const session =
      await stripe.checkout.sessions.retrieve(
        sessionId
      );

    const bookingId =
      session.metadata?.bookingId;

    if (
      !bookingId ||
      session.mode !== "payment" ||
      session.currency !== "usd"
    ) {
      return {
        status: "invalid",
      };
    }

    // Never confirm an unpaid session.

    if (session.payment_status !== "paid") {
      if (session.status === "complete") {
        return {
          status: "processing",
        };
      }

      return {
        status: "unpaid",
      };
    }

    // Retrieve booking from database.

    const [bookingData] = await db
      .select({
        booking: bookings,

        serviceTitle: services.title,
      })
      .from(bookings)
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

    if (!bookingData) {
      return {
        status: "review",
      };
    }

    const {
      booking,
      serviceTitle,
    } = bookingData;

    // Validate booking reference.

    if (
      session.metadata?.referenceCode &&
      session.metadata.referenceCode !==
        booking.referenceCode
    ) {
      return {
        status: "review",
      };
    }

    // A paid but cancelled booking
    // requires manual reconciliation.

    if (booking.status === "cancelled") {
      return {
        status: "review",
      };
    }

    // Find the exact Stripe payment record.

    const [payment] = await db
      .select()
      .from(payments)
      .where(
        and(
          eq(
            payments.bookingId,
            booking.id
          ),

          eq(
            payments.stripeSessionId,
            session.id
          )
        )
      )
      .limit(1);

    // Stripe payment may be successful
    // while the webhook is still processing.

    if (
      !payment ||
      payment.status === "pending"
    ) {
      return {
        status: "processing",
      };
    }

    if (payment.status !== "paid") {
      return {
        status: "review",
      };
    }

    // Validate payment amounts.

    const expectedDeposit = Math.round(
      booking.totalPrice * 0.5
    );

    if (
      session.amount_total !== expectedDeposit ||
      payment.amount !== expectedDeposit ||
      booking.depositPaid !== expectedDeposit
    ) {
      return {
        status: "review",
      };
    }

    // Booking must be confirmed by webhook.

    if (
      booking.status !== "confirmed" &&
      booking.status !== "completed"
    ) {
      return {
        status: "processing",
      };
    }

    const formattedDate =
      booking.date.toLocaleDateString(
        "en-US",
        {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC",
        }
      );

    return {
      status: "confirmed",

      referenceCode:
        booking.referenceCode,

      serviceTitle,

      date: formattedDate,

      timeSlot: booking.timeSlot,

      durationMinutes:
        booking.durationMinutes,

      totalPrice: booking.totalPrice,

      depositPaid: booking.depositPaid,

      remainingBalance:
        booking.totalPrice -
        booking.depositPaid,
    };
  } catch (error) {
    console.error(
      "Payment verification failed:",
      error
    );

    return {
      status: "error",
    };
  }
}

// ─── PAYMENT STATUS CONTENT ─────────────────────

async function BookingSuccessContent({
  searchParams,
}: PageProps) {
  const params = await searchParams;

  const sessionId =
    typeof params.session_id === "string"
      ? params.session_id
      : null;

  const result: PaymentResult = sessionId
    ? await verifyPayment(sessionId)
    : {
        status: "invalid",
      };

  // ─── CONFIRMED BOOKING ─────────────────────

  if (result.status === "confirmed") {
    return (
      <Card className="bg-studio-dark border-border max-w-lg w-full shadow-2xl shadow-black/50">
        <CardContent className="p-6 md:p-10">

          {/* Success icon */}

          <div className="text-center">
            <div className="mx-auto w-20 h-20 bg-green-500/10 border border-green-500/20 rounded-full flex items-center justify-center mb-6">
              <CheckCircle2 className="text-green-500 w-10 h-10" />
            </div>

            <h1 className="text-3xl font-heading font-bold text-white mb-3">
              Booking Confirmed!
            </h1>

            <p className="text-muted-foreground leading-relaxed mb-8">
              Your deposit has been successfully
              received and your studio session
              is confirmed.
            </p>
          </div>

          {/* Booking reference */}

          <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-5 text-center mb-6">
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
              Booking Reference
            </p>

            <p className="text-2xl font-bold tracking-wider text-yellow-500">
              {result.referenceCode}
            </p>

            <p className="text-xs text-muted-foreground mt-2">
              Keep this reference for your records.
            </p>
          </div>

          {/* Session details */}

          <div className="rounded-xl border border-border bg-black/20 p-5 mb-5">
            <div className="flex items-center gap-2 mb-5">
              <CalendarDays className="w-5 h-5 text-yellow-500" />

              <h2 className="font-heading font-semibold text-white">
                Session Details
              </h2>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">
                  Service
                </span>

                <span className="text-white font-medium text-right">
                  {result.serviceTitle}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">
                  Date
                </span>

                <span className="text-white font-medium text-right">
                  {result.date}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">
                  Time
                </span>

                <span className="text-white font-medium">
                  {result.timeSlot}
                </span>
              </div>

              {result.durationMinutes !== null && (
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">
                    Duration
                  </span>

                  <span className="text-white font-medium">
                    {result.durationMinutes / 60} hours
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Payment summary */}

          <div className="rounded-xl border border-border bg-black/20 p-5 mb-6">
            <div className="flex items-center gap-2 mb-5">
              <Receipt className="w-5 h-5 text-yellow-500" />

              <h2 className="font-heading font-semibold text-white">
                Payment Summary
              </h2>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">
                  Total Booking
                </span>

                <span className="text-white font-medium">
                  {formatPrice(result.totalPrice)}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">
                  Deposit Paid
                </span>

                <span className="text-green-500 font-semibold">
                  {formatPrice(result.depositPaid)}
                </span>
              </div>

              <div className="border-t border-border pt-4 flex justify-between gap-4">
                <span className="text-white font-medium">
                  Remaining Balance
                </span>

                <span className="text-yellow-500 font-bold text-lg">
                  {formatPrice(
                    result.remainingBalance
                  )}
                </span>
              </div>
            </div>
          </div>

          <p className="text-center text-sm text-muted-foreground leading-relaxed mb-6">
            Please check your inbox for your
            booking confirmation. Your remaining
            balance is payable according to the
            studio&apos;s payment policy.
          </p>

          {/* Navigation */}

          <div className="space-y-3">
            <Button
              asChild
              className="w-full py-6 text-base"
            >
              <Link href="/my-booking">
                View My Booking
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              className="w-full py-6"
            >
              <Link href="/">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Home
              </Link>
            </Button>
          </div>

        </CardContent>
      </Card>
    );
  }

  // ─── PAYMENT PROCESSING ────────────────────

  if (result.status === "processing") {
    return (
      <Card className="bg-studio-dark border-border max-w-md w-full text-center shadow-2xl shadow-black/50">
        <CardContent className="p-8 md:p-10">

          <div className="mx-auto w-20 h-20 rounded-full bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center mb-6">
            <Clock3 className="w-10 h-10 text-yellow-500" />
          </div>

          <h1 className="text-2xl font-heading font-bold text-white mb-3">
            Payment Processing
          </h1>

          <p className="text-muted-foreground leading-relaxed mb-8">
            We are verifying your payment and
            booking details. This may take a few
            moments. Please do not make another
            payment.
          </p>

          <Button
            asChild
            className="w-full py-6 mb-3"
          >
            <Link
              href={`/booking/success?session_id=${encodeURIComponent(
                sessionId || ""
              )}`}
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Check Payment Status
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            className="w-full py-6"
          >
            <Link href="/my-booking">
              View My Booking
            </Link>
          </Button>

        </CardContent>
      </Card>
    );
  }

  // ─── INVALID / UNPAID / ERROR ───────────────

  const messages = {
    unpaid: {
      title: "Payment Not Completed",

      description:
        "Your payment has not been completed. Your booking is not confirmed yet.",
    },

    invalid: {
      title: "Invalid Payment Session",

      description:
        "We could not find a valid payment session. Please check your booking details.",
    },

    review: {
      title: "Payment Under Review",

      description:
        "Your payment requires additional verification. Please contact the studio and do not make another payment.",
    },

    error: {
      title: "Unable to Verify Payment",

      description:
        "We could not verify your payment at this time. If you have already paid, please do not make another payment.",
    },
  };

  const message = messages[result.status];

  return (
    <Card className="bg-studio-dark border-border max-w-md w-full text-center shadow-2xl shadow-black/50">
      <CardContent className="p-8 md:p-10">

        <div className="mx-auto w-20 h-20 rounded-full bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center mb-6">
          <AlertCircle className="w-10 h-10 text-yellow-500" />
        </div>

        <h1 className="text-2xl font-heading font-bold text-white mb-3">
          {message.title}
        </h1>

        <p className="text-muted-foreground leading-relaxed mb-8">
          {message.description}
        </p>

        <div className="space-y-3">

          {sessionId &&
            result.status === "error" && (
              <Button
                asChild
                className="w-full py-6"
              >
                <Link
                  href={`/booking/success?session_id=${encodeURIComponent(
                    sessionId
                  )}`}
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Try Again
                </Link>
              </Button>
            )}

          <Button
            asChild
            className="w-full py-6"
          >
            <Link href="/my-booking">
              View My Booking
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            className="w-full py-6"
          >
            <Link href="/">
              Back to Home
            </Link>
          </Button>

        </div>

      </CardContent>
    </Card>
  );
}

// ─── LOADING STATE ─────────────────────────────

function PaymentVerificationLoading() {
  return (
    <Card className="bg-studio-dark border-border max-w-md w-full text-center">
      <CardContent className="p-10">

        <Loader2 className="w-12 h-12 text-yellow-500 animate-spin mx-auto mb-6" />

        <h2 className="text-xl font-heading font-semibold text-white mb-3">
          Verifying Your Payment
        </h2>

        <p className="text-muted-foreground">
          Please wait while we verify your
          booking details.
        </p>

      </CardContent>
    </Card>
  );
}

// ─── PAGE ──────────────────────────────────────

export default function BookingSuccessPage({
  searchParams,
}: PageProps) {
  return (
    <div className="bg-studio-black min-h-screen flex items-center justify-center py-20 px-4">

      <Suspense
        fallback={
          <PaymentVerificationLoading />
        }
      >
        <BookingSuccessContent
          searchParams={searchParams}
        />
      </Suspense>

    </div>
  );
}
