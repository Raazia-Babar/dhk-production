"use server";

import { db } from "@/db";
import { bookings, payments, users, services } from "@/db/schema";
import { eq, desc } from "drizzle-orm";

export async function getReportsDataAction() {
  // Get all confirmed/completed bookings
  const allBookings = await db.select({
    booking: bookings,
    customer: users,
    service: services,
  })
  .from(bookings)
  .innerJoin(users, eq(bookings.customerId, users.id))
  .innerJoin(services, eq(bookings.serviceId, services.id))
  .orderBy(desc(bookings.date));

  const totalRevenue = allBookings.reduce((sum, b) => sum + b.booking.depositPaid, 0);
  const totalBookings = allBookings.length;
  const confirmedBookings = allBookings.filter(b => b.booking.status === "confirmed" || b.booking.status === "completed").length;

  return {
    bookings: allBookings,
    stats: {
      totalRevenue,
      totalBookings,
      confirmedBookings,
    }
  };
}