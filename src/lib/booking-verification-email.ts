import "server-only";

import { Resend } from "resend";

export async function sendBookingVerificationEmail(
  email: string,
  code: string
) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.BOOKING_EMAIL_FROM;

  if (!apiKey || !from) {
    throw new Error(
      "Booking verification email is not configured."
    );
  }

  const resend = new Resend(apiKey);

  const result = await resend.emails.send({
    from,
    to: email,

    subject: "DHK Productions - Booking Verification",

    text: `Your booking verification code is ${code}. It expires in 10 minutes. Do not share this code with anyone.`,

    html: `
      <div style="
        font-family: Arial, sans-serif;
        background: #0B0B0F;
        color: #ffffff;
        padding: 35px;
        border-radius: 12px;
      ">
        <h2 style="color: #D4AF37;">
          Verify Your Booking
        </h2>

        <p>
          Enter the following verification code
          to securely access your studio booking.
        </p>

        <div style="
          background: #1C1C25;
          border: 1px solid #D4AF37;
          border-radius: 8px;
          padding: 25px;
          text-align: center;
          margin: 25px 0;
        ">
          <span style="
            font-size: 32px;
            letter-spacing: 10px;
            font-weight: bold;
            color: #D4AF37;
          ">
            ${code}
          </span>
        </div>

        <p>
          This code expires in 10 minutes.
        </p>

        <p>
          Do not share this code with anyone.
          If you did not request it, you can
          ignore this email.
        </p>

        <p style="
          color: #9A9AAB;
          font-size: 12px;
          margin-top: 30px;
        ">
          DHK Productions
        </p>
      </div>
    `,
  });

  if (result.error || !result.data?.id) {
    throw new Error(
      "Unable to send booking verification email."
    );
  }

  return {
    success: true,
  };
}