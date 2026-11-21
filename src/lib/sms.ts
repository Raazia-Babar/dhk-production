import twilio from "twilio";

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

export async function sendSMS(to: string, message: string) {
  try {
    // Agar test mode mein hain aur number verified nahi hai, toh error catch hoga
    const response = await client.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: to,
    });

    console.log("📱 SMS sent successfully:", response.sid);
    return { success: true, sid: response.sid };
  } catch (error: any) {
    console.error("📱 SMS failed:", error.message);
    return { success: false, error: error.message };
  }
}