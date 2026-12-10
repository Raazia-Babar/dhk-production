import { config } from "dotenv";
import { Resend } from "resend";

config({ path: ".env.local" });

async function main() {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.BOOKING_EMAIL_FROM;
  const to = process.argv[2];

  if (!apiKey || !from) {
    throw new Error("Missing Resend environment variables.");
  }

  if (!to) {
    throw new Error("Please provide a recipient email.");
  }

  const resend = new Resend(apiKey);

  console.log("Testing DHK Productions email...");
  console.log("From:", from);
  console.log("To:", to);

  const { data, error } = await resend.emails.send({
    from,
    to: [to],
    subject: "DHK Productions - Email Configuration Test",
    html: `
      <div style="background:#111;color:#fff;padding:30px;font-family:Arial;border-radius:12px;">
        <h1 style="color:#d4af37;">DHK Productions</h1>
        <h2>Email Configuration Test</h2>
        <p>This is a test email from DHK Productions.</p>
        <p>Our email integration is working successfully.</p>
        <hr style="border-color:#333;" />
        <p style="color:#d4af37;">DHK Productions Team</p>
      </div>
    `,
  });

  if (error) {
    console.error("FAILED:", error);
    process.exitCode = 1;
    return;
  }

  console.log("SUCCESS: Email accepted by Resend.");
  console.log("Email ID:", data?.id);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});