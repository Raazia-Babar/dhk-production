"use server";
import { db } from "@/db";
import { staffTimeOff, bookings } from "@/db/schema";
import { validateSession } from "@/lib/auth";
import { and, eq, inArray, sql, asc } from "drizzle-orm";
import { formatInTimeZone } from "date-fns-tz";
import { revalidatePath } from "next/cache";

export async function getMyTimeOffAction() {
  const { user } = await validateSession();
  if (!user || user.role !== "staff") return { success: false, days: [] as string[], error: "Unauthorized." };
  const rows = await db.select({ day: staffTimeOff.day }).from(staffTimeOff).where(eq(staffTimeOff.staffId, user.id)).orderBy(asc(staffTimeOff.day));
  return { success: true, days: rows.map(r => r.day), error: "" };
}
export async function setMyTimeOffAction(day: string, unavailable: boolean) {
  try {
    const { user } = await validateSession();
    if (!user || user.role !== "staff") return { success: false, error: "Unauthorized." };
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || typeof unavailable !== "boolean") return { success: false, error: "Invalid date." };
    const parsed = new Date(day + "T00:00:00Z");
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== day) return { success: false, error: "Invalid date." };
    const today = formatInTimeZone(new Date(), process.env.STUDIO_TIMEZONE || "UTC", "yyyy-MM-dd");
    if (unavailable && day < today) return { success: false, error: "Choose today or a future date." };
    const result = await db.transaction(async tx => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('dhk-studio-booking'), hashtext(${day}))`);
      if (unavailable) {
        const [conflict] = await tx.select({ id: bookings.id }).from(bookings).where(and(eq(bookings.engineerId,user.id), sql`${bookings.date}::date = ${day}::date`, inArray(bookings.status,["pending","confirmed"]))).limit(1);
        if (conflict) return { success: false, error: "You have a reservation on this date. Contact the studio before taking time off." };
        await tx.insert(staffTimeOff).values({staffId:user.id,day}).onConflictDoNothing();
      } else {
        await tx.delete(staffTimeOff).where(and(eq(staffTimeOff.staffId,user.id),eq(staffTimeOff.day,day)));
      }
      return { success: true, error: "" };
    });
    if (result.success) { revalidatePath("/staff/availability"); revalidatePath("/booking"); revalidatePath("/my-booking"); }
    return result;
  } catch (error) { console.error("Time off update failed",error); return {success:false,error:"Unable to update time off."}; }
}
