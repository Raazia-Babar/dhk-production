"use server";

import { db } from "@/db";
import { bookings, users, services, payments } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function getBookingsAction() {
  const results = await db.select({
    booking: bookings,
    customer: users,
    service: services,
  })
  .from(bookings)
  .innerJoin(users, eq(bookings.customerId, users.id))
  .innerJoin(services, eq(bookings.serviceId, services.id))
  .orderBy(desc(bookings.createdAt));

  return results;
}

export async function updateBookingStatusAction(bookingId: string, newStatus: "pending" | "confirmed" | "cancelled" | "completed") {
  await db.update(bookings).set({ status: newStatus }).where(eq(bookings.id, bookingId));
  revalidatePath("/admin/bookings");
  return { success: true };
}