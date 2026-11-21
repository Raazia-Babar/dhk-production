"use server";

import { db } from "@/db";
import { bookings, payments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { stripe } from "@/lib/stripe";
import { revalidatePath } from "next/cache";

export async function cancelBookingAction(bookingId: string) {
  try {
    const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
    if (!booking) return { success: false, error: "Booking not found." };

    const [payment] = await db.select().from(payments).where(eq(payments.bookingId, bookingId)).limit(1);

    // Policy: 48 hours cancellation window
    const sessionDate = new Date(booking.date);
    const now = new Date();
    const hoursUntilSession = (sessionDate.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (hoursUntilSession < 48) {
      return { success: false, error: "Cancellations must be made at least 48 hours in advance." };
    }

    // Issue Stripe Refund
    if (payment && payment.stripeSessionId) {
      const session = await stripe.checkout.sessions.retrieve(payment.stripeSessionId);
      if (session.payment_intent) {
        await stripe.refunds.create({ payment_intent: session.payment_intent as string });
      }
    }

    await db.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, bookingId));
    await db.update(payments).set({ status: "refunded" }).where(eq(payments.bookingId, bookingId));

    revalidatePath("/my-booking");
    revalidatePath("/admin/bookings");
    return { success: true };
  } catch (error) {
    return { success: false, error: "Failed to process cancellation." };
  }
}