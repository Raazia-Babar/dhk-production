import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendBookingConfirmationEmail(
  toEmail: string, 
  customerName: string, 
  bookingRef: string, 
  serviceTitle: string, 
  date: string, 
  timeSlot: string, 
  depositAmount: number
) {
  try {
    // ⚠️ IMPORTANT: Resend free plan only allows sending to YOUR OWN email.
    // Client ke live domain ke baad hum isko `toEmail` kar denge.
    const testingEmail = "raaziach23@gmail.com";

    await resend.emails.send({
      from: "DHK Productions <onboarding@resend.dev>",
      to: testingEmail, // 👈 temporary for testing
      subject: `✅ Booking Confirmed - ${bookingRef}`,
      html: `
        <div style="font-family: Arial, sans-serif; background: #0B0B0F; color: #fff; padding: 40px; border-radius: 8px;">
          <h2 style="color: #D4AF37;">Booking Confirmed!</h2>
          <p>Hi ${customerName},</p>
          <p>Your session at DHK Productions is officially confirmed.</p>
          <div style="background: #1C1C25; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Reference:</strong> ${bookingRef}</p>
            <p><strong>Service:</strong> ${serviceTitle}</p>
            <p><strong>Date:</strong> ${date}</p>
            <p><strong>Time:</strong> ${timeSlot}</p>
            <p><strong>Deposit Paid:</strong> $${(depositAmount / 100).toFixed(2)}</p>
          </div>
          <p>We look forward to seeing you!</p>
          <p style="color: #9A9AAB; font-size: 12px; margin-top: 30px;">DHK Productions</p>
        </div>
      `,
    });
    console.log("📧 Confirmation email sent successfully to", testingEmail);
  } catch (error) {
    console.error("Email failed:", error);
  }
}