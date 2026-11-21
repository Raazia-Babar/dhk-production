"use server";

import { db } from "@/db";
import { bookings } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function rescheduleBookingAction(bookingId: string, newDate: string, newTimeSlot: string) {
  try {
    // 1. Check policy (48 hours before)
    const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
    if (!booking) return { success: false, error: "Booking not found." };

    const hoursUntilSession = (new Date(booking.date).getTime() - Date.now()) / (1000 * 60 * 60);
    if (hoursUntilSession < 48) {
      return { success: false, error: "Reschedules must be made at least 48 hours in advance." };
    }

    // 2. Check if new slot is available
    const [conflict] = await db.select().from(bookings)
      .where(and(
        eq(bookings.date, new Date(newDate)),
        eq(bookings.timeSlot, newTimeSlot),
        eq(bookings.status, "confirmed")
      )).limit(1);

    if (conflict) return { success: false, error: "That time slot is already booked." };

    // 3. Update booking
    await db.update(bookings)
      .set({ date: new Date(newDate), timeSlot: newTimeSlot })
      .where(eq(bookings.id, bookingId));

    revalidatePath("/my-booking");
    revalidatePath("/admin/bookings");
    return { success: true };
  } catch (error) {
    return { success: false, error: "Failed to reschedule." };
  }
}