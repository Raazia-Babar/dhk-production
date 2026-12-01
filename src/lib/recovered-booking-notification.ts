import "server-only";
import { db } from "@/db";
import { bookings, users, services } from "@/db/schema";
import { eq } from "drizzle-orm";
import { sendBookingConfirmationEmail } from "@/lib/email";
import { sendSMS } from "@/lib/sms";

export async function notifyRecoveredBooking(bookingId: string) {
  const [row] = await db.select({ booking: bookings, name: users.firstName,
    email: users.email, phone: users.phone, service: services.title })
    .from(bookings).innerJoin(users, eq(bookings.customerId, users.id))
    .innerJoin(services, eq(bookings.serviceId, services.id))
    .where(eq(bookings.id, bookingId)).limit(1);
  if (!row || row.booking.status !== "confirmed" || row.booking.depositPaid <= 0) return;
  const b = row.booking;
  const date = b.date.toLocaleDateString("en-US", { timeZone: "UTC" });
  const tasks = [sendBookingConfirmationEmail(row.email, row.name, b.referenceCode,
    row.service, date, b.timeSlot, b.depositPaid)];
  const results = await Promise.allSettled(tasks);
  if (results.some(r => r.status === "rejected")) console.error("Recovered confirmation email failed:", bookingId);
  if (row.phone) {
    const result = await sendSMS(row.phone, `DHK Productions: Booking confirmed! Ref: ${b.referenceCode}. Date: ${date} at ${b.timeSlot}.`);
    if (!result.success) console.error("Recovered confirmation SMS failed:", bookingId);
  }
}