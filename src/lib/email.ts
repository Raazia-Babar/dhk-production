import "server-only";
import { Resend } from "resend";

export async function sendBookingConfirmationEmail(
  toEmail: string, customerName: string, bookingRef: string,
  serviceTitle: string, date: string, timeSlot: string, depositAmount: number
) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.BOOKING_EMAIL_FROM;
  if (!key || !from) throw new Error("Confirmation email is not configured.");
  const resend = new Resend(key);
  const result = await resend.emails.send({
    from, to: toEmail,
    subject: `Booking Confirmed - ${bookingRef}`,
    text: `Hi ${customerName},\n\nYour DHK Productions booking is confirmed.\nReference: ${bookingRef}\nService: ${serviceTitle}\nDate: ${date}\nTime: ${timeSlot}\nDeposit paid: $${(depositAmount / 100).toFixed(2)}\n\nWe look forward to seeing you!`,
  }, { idempotencyKey: `dhk-confirmation-${bookingRef}` });
  if (result.error || !result.data?.id) throw new Error("Confirmation email failed.");
}
