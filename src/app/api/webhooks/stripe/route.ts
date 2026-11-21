import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { db } from "@/db";
import { bookings, payments, users, services } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { sendBookingConfirmationEmail } from "@/lib/email";
import { sendSMS } from "@/lib/sms"; // 👈 SMS import

export async function POST(req: Request) {
  const body = await req.text();
  const signature = (await headers()).get("Stripe-Signature") as string;

  let event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err: any) {
    console.error(`❌ Signature failed:`, err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // 🔍 FULL DEBUG DUMP
  console.log("\n\n═══════════════════════════════════════");
  console.log("🔔 WEBHOOK RECEIVED:", event.type);
  console.log("🆔 Event ID:", event.id);
  console.log("📅 Event Created:", new Date(event.created * 1000).toISOString());
  console.log("🌐 Livemode:", event.livemode);
  
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as any;
    console.log("📦 SESSION ID:", session.id);
    console.log("📦 SESSION METADATA:", JSON.stringify(session.metadata, null, 2));
    console.log("📦 SESSION CUSTOMER_EMAIL:", session.customer_email);
    console.log("📦 SESSION CUSTOMER_DETAILS:", JSON.stringify(session.customer_details, null, 2));
    console.log("📦 SESSION AMOUNT_TOTAL:", session.amount_total);
    console.log("📦 SESSION SUCCESS_URL:", session.success_url);
    console.log("📦 SESSION CANCEL_URL:", session.cancel_url);
    console.log("═══════════════════════════════════════\n\n");

    let bookingId = session.metadata?.bookingId;
    const amountPaid = session.amount_total;
    const customerEmail = session.customer_email || session.customer_details?.email;

    // Fallback if metadata missing
    if (!bookingId && customerEmail) {
      console.log("⚠️ Metadata missing! Searching by email:", customerEmail);
      const [user] = await db.select().from(users).where(eq(users.email, customerEmail)).limit(1);
      
      if (user) {
        const [pendingBooking] = await db.select().from(bookings)
          .where(and(eq(bookings.customerId, user.id), eq(bookings.status, "pending")))
          .orderBy(desc(bookings.createdAt))
          .limit(1);
        
        if (pendingBooking) {
          bookingId = pendingBooking.id;
          console.log("✅ Found pending booking via email:", bookingId);
        }
      } else {
        console.log("❌ No user found with email:", customerEmail);
      }
    }

    if (bookingId) {
      try {
        await db.update(bookings).set({ status: "confirmed", depositPaid: amountPaid }).where(eq(bookings.id, bookingId));
        console.log("✅ Booking confirmed in DB.");

        await db.insert(payments).values({ bookingId, stripeSessionId: session.id, amount: amountPaid, status: "paid" });
        console.log("✅ Payment recorded.");

        const [bookingData] = await db.select({ booking: bookings, customer: users, service: services })
          .from(bookings)
          .innerJoin(users, eq(bookings.customerId, users.id))
          .innerJoin(services, eq(bookings.serviceId, services.id))
          .where(eq(bookings.id, bookingId))
          .limit(1);

        if (bookingData) {
          console.log("📧 Sending email to:", bookingData.customer.email);
          await sendBookingConfirmationEmail(
            bookingData.customer.email,
            bookingData.customer.firstName,
            bookingData.booking.referenceCode,
            bookingData.service.title,
            bookingData.booking.date.toLocaleDateString('en-US'),
            bookingData.booking.timeSlot,
            amountPaid
          );
          console.log("✅ Email sent.");

          // 👇 SMS Logic
          if (bookingData.customer.phone) {
            console.log("📱 Sending SMS to:", bookingData.customer.phone);
            const smsMessage = `DHK Productions: Booking Confirmed! Ref: ${bookingData.booking.referenceCode}. Date: ${new Date(bookingData.booking.date).toLocaleDateString()} at ${bookingData.booking.timeSlot}. See you there!`;
            
            // SMS error handle karne ke liye try-catch
            try {
              await sendSMS(bookingData.customer.phone, smsMessage);
              console.log("✅ SMS sent.");
            } catch (smsError) {
              console.log("⚠️ SMS failed (but booking is confirmed):", smsError);
            }
          } else {
            console.log("⚠️ No phone number provided, skipping SMS.");
          }
        }
      } catch (dbError) {
        console.error("❌ DB Error:", dbError);
      }
    } else {
      console.error("❌ Could not find booking.");
    }
  }

  return NextResponse.json({ received: true });
}