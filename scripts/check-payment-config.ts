import { config } from "dotenv";

config({ path: ".env.local" });

const env = process.env;

console.log("\n=== DHK PAYMENT CONFIGURATION AUDIT ===\n");

console.table({
  stripeTestMode:
    env.STRIPE_SECRET_KEY?.startsWith("sk_test_") ?? false,

  publishableTestMode:
    env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith("pk_test_") ?? false,

  webhookConfigured:
    env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_") ?? false,

  frontendCheckout:
    env.NEXT_PUBLIC_BOOKING_CHECKOUT_ENABLED ?? "MISSING",

  backendCheckout:
    env.BOOKING_CHECKOUT_ENABLED ?? "MISSING",

  appUrl:
    env.NEXT_PUBLIC_APP_URL ?? "MISSING",

  databaseConfigured:
    Boolean(env.DATABASE_URL),

  resendConfigured:
    Boolean(env.RESEND_API_KEY),

  emailSender:
    env.BOOKING_EMAIL_FROM ?? "MISSING",

  cronSecretConfigured:
    Boolean(env.CRON_SECRET),

  bookingVerificationConfigured:
    Boolean(env.BOOKING_VERIFICATION_SECRET),
});

console.log("\n=== AUDIT COMPLETE ===\n");