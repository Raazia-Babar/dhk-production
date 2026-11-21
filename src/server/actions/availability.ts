"use server";

import { db } from "@/db";
import { staffAvailability } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function getStaffAvailabilityAction(staffId: string) {
  return await db.select().from(staffAvailability).where(eq(staffAvailability.staffId, staffId));
}

export async function saveAvailabilityAction(staffId: string, dayOfWeek: number, startTime: string, endTime: string, isAvailable: boolean) {
  const [existing] = await db.select().from(staffAvailability)
    .where(and(eq(staffAvailability.staffId, staffId), eq(staffAvailability.dayOfWeek, dayOfWeek)))
    .limit(1);

  if (existing) {
    await db.update(staffAvailability)
      .set({ startTime, endTime, isAvailable })
      .where(eq(staffAvailability.id, existing.id));
  } else {
    await db.insert(staffAvailability).values({ staffId, dayOfWeek, startTime, endTime, isAvailable });
  }

  revalidatePath("/staff/availability");
  return { success: true };
}