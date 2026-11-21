import { NextResponse } from "next/server";
import { db } from "@/db";
import { bookings, users, services } from "@/db/schema";
import { eq, and, gte, lte } from "drizzle-orm";
import { Resend } from "resend";
import { sendSMS } from "@/lib/sms";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function GET(req: Request) {
  // Security check taake koi aur is URL ko hit na kar sake
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const now = new Date();
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // 1. Fetch bookings exactly 24 hours from now
    const upcomingBookings = await db.select({
      booking: bookings,
      customer: users,
      service: services,
    })
    .from(bookings)
    .innerJoin(users, eq(bookings.customerId, users.id))
    .innerJoin(services, eq(bookings.serviceId, services.id))
    .where(
      and(
        eq(bookings.status, "confirmed"),
        gte(bookings.date, now),
        lte(bookings.date, in24Hours)
      )
    );

    console.log(`Found ${upcomingBookings.length} upcoming bookings for reminders.`);

    // 2. Loop through and send emails/SMS
    for (const b of upcomingBookings) {
      const dateStr = new Date(b.booking.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      
      // Email
      try {
        await resend.emails.send({
          from: "DHK Productions <onboarding@resend.dev>",
          to: b.customer.email, // Testing ke liye yahan apna email daal sakte hain
          subject: `Reminder: Your session at DHK is tomorrow!`,
          html: `
            <div style="font-family: Arial; padding: 20px; background: #0B0B0F; color: #fff; border-radius: 8px;">
              <h2 style="color: #D4AF37;">See you tomorrow!</h2>
              <p>Hi ${b.customer.firstName}, this is a friendly reminder about your upcoming session.</p>
              <p><strong>Service:</strong> ${b.service.title}</p>
              <p><strong>Date:</strong> ${dateStr}</p>
              <p><strong>Time:</strong> ${b.booking.timeSlot}</p>
              <p><strong>Reference:</strong> ${b.booking.referenceCode}</p>
              <p>If you need to reschedule, please do so via your My Booking page.</p>
            </div>
          `,
        });
        console.log(`Reminder email sent to ${b.customer.email}`);
      } catch (err) {
        console.error(`Failed to send email to ${b.customer.email}`, err);
      }

      // SMS
      if (b.customer.phone) {
        const smsMessage = `DHK Reminder: Your session is tomorrow at ${b.booking.timeSlot}. Ref: ${b.booking.referenceCode}. See you soon!`;
        await sendSMS(b.customer.phone, smsMessage);
      }
    }

    return NextResponse.json({ success: true, processed: upcomingBookings.length });
  } catch (error) {
    console.error("Cron job failed:", error);
    return NextResponse.json({ success: false, error: "Cron job failed" }, { status: 500 });
  }
}