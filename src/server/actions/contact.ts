"use server";

import { Resend } from "resend";
import { z } from "zod";

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(10).max(3000),
});

export async function sendContactMessageAction(
  formData: FormData
) {
  const parsed = contactSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    message: formData.get("message"),
  });

  if (!parsed.success) {
    return {
      error: "Please enter valid contact details and a message.",
    };
  }

  const { name, email, message } = parsed.data;

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.BOOKING_EMAIL_FROM;
  const to = process.env.CONTACT_EMAIL_TO;

  if (!apiKey || !from || !to) {
    console.error("Contact email configuration is missing.");

    return {
      error: "Contact service is temporarily unavailable.",
    };
  }

  try {
    const resend = new Resend(apiKey);

    const { data, error } = await resend.emails.send({
      from,
      to: [to],
      replyTo: email,
      subject: "DHK Productions - New Contact Message",
      text: `
DHK PRODUCTIONS
New Contact Message

Name: ${name}
Email: ${email}

Message:
${message}

You can reply directly to this email
to contact the customer.
      `.trim(),
    });

    if (error || !data?.id) {
      console.error("Contact email delivery request failed.");

      return {
        error: "Failed to send message. Please try again.",
      };
    }

    return { success: true };
  } catch {
    console.error("Contact form request failed.");

    return {
      error: "Failed to send message. Please try again.",
    };
  }
}