import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { stripe } from "@/lib/stripe";
import { reconcileStripeRefund } from "@/lib/refund-reconciliation";
import { z } from "zod";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const headers = { "Cache-Control": "no-store" };
  if (!secret) return NextResponse.json({ success: false }, { status: 503, headers });
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return NextResponse.json({ success: false }, { status: 401, headers });
  }
  const started = Date.now();
  const summary = { processed: 0, refunded: 0, pending: 0, manualReview: 0, errors: 0, incomplete: false };
  try {
    // Inspect recent Stripe refunds, never create a new refund here.
    const recent = await stripe.refunds.list({ created: { gte: Math.floor(started / 1000) - 7 * 86400 }, limit: 100 });
    summary.incomplete = recent.has_more;
    for (const refund of recent.data) {
      if (Date.now() - started > 40000) { summary.incomplete = true; break; }
      if (!z.uuid().safeParse(refund.metadata?.bookingId).success) continue;
      if (refund.status === "failed" || refund.status === "canceled") continue;
      summary.processed++;
      try {
        const result = await reconcileStripeRefund(refund.id);
        if (result.status === "refunded") summary.refunded++;
        else if (result.status === "pending") summary.pending++;
        else if (!result.success) summary.manualReview++;
      } catch { summary.errors++; }
    }
    if (summary.refunded) {
      for (const path of ["/booking", "/my-booking", "/admin", "/admin/bookings", "/admin/reports", "/staff", "/staff/bookings"]) revalidatePath(path);
    }
    return NextResponse.json({ success: true, ...summary }, { headers });
  } catch {
    return NextResponse.json({ success: false, ...summary }, { status: 500, headers });
  }
}
