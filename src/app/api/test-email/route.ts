import { NextResponse } from "next/server";
import { Resend } from "resend";

export async function POST() {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    
    if (!apiKey) {
      return NextResponse.json({ error: "RESEND_API_KEY missing in .env.local" }, { status: 500 });
    }

    const resend = new Resend(apiKey);

    const result = await resend.emails.send({
      from: "DHK Productions <onboarding@resend.dev>",
      to: "raaziach23@gmail.com", // 👈 APNA EMAIL YAHAN
      subject: "DHK Test Email",
      html: "<h1>Hello from DHK!</h1><p>If you see this, Resend is working.</p>",
    });

    console.log("Resend Response:", result);
    return NextResponse.json({ success: true, result });
  } catch (error: any) {
    console.error("Resend Error:", error);
    return NextResponse.json({ 
      success: false, 
      error: error.message,
      details: error 
    }, { status: 500 });
  }
}