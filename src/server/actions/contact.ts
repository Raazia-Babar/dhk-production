"use server";

import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendContactMessageAction(formData: FormData) {
  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const message = formData.get("message") as string;

  if (!name || !email || !message) {
    return { error: "All fields are required." };
  }

  try {
    // Client ko bhejne ke liye (Testing ke liye aapka email)
    await resend.emails.send({
      from: "DHK Contact Form <onboarding@resend.dev>",
      to: "raaziach23@gmail.com", // 👈 Apna email yahan
      subject: `New Contact Message from ${name}`,
      html: `
        <div style="font-family: Arial; padding: 20px;">
          <h2>New Contact Message</h2>
          <p><strong>Name:</strong> ${name}</p>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Message:</strong></p>
          <p style="background: #f5f5f5; padding: 15px; border-radius: 5px;">${message}</p>
        </div>
      `,
    });
    return { success: true };
  } catch (error) {
    return { error: "Failed to send message. Please try again." };
  }
}