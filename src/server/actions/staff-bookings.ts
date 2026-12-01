
"use server";

import { db } from "@/db";

import {
  bookings,
  users,
  services,
  staffAvailability,
} from "@/db/schema";

import {
  eq,
  and,
  asc,
  inArray,
} from "drizzle-orm";

import { validateSession } from "@/lib/auth";
import { formatInTimeZone } from "date-fns-tz";

const STUDIO_TIMEZONE =
  process.env.STUDIO_TIMEZONE || "UTC";

export async function getStaffBookingsAction() {
  const { user } = await validateSession();

  if (!user || user.role !== "staff") {
    throw new Error("Unauthorized request.");
  }

  const results = await db
    .select({
      booking: {
        id: bookings.id,

        referenceCode:
          bookings.referenceCode,

        date: bookings.date,

        timeSlot: bookings.timeSlot,

        durationMinutes:
          bookings.durationMinutes,

        engineerPreference:
          bookings.engineerPreference,

        guestCount: bookings.guestCount,

        notes: bookings.notes,

        status: bookings.status,
      },

      customer: {
        firstName: users.firstName,
        lastName: users.lastName,
      },

      service: {
        title: services.title,
      },
    })
    .from(bookings)
    .innerJoin(
      users,
      eq(bookings.customerId, users.id)
    )
    .innerJoin(
      services,
      eq(bookings.serviceId, services.id)
    )
    .where(
      and(
        eq(bookings.engineerId, user.id),

        inArray(bookings.status, [
          "confirmed",
          "completed",
        ])
      )
    )
    .orderBy(asc(bookings.date));

  return results;
}

export async function getStaffDashboardAction() {
  const { user } = await validateSession();

  if (!user || user.role !== "staff") {
    throw new Error("Unauthorized request.");
  }

  const assignedBookings =
    await getStaffBookingsAction();

  const availability = await db
    .select({
      dayOfWeek: staffAvailability.dayOfWeek,

      startTime: staffAvailability.startTime,

      endTime: staffAvailability.endTime,

      isAvailable: staffAvailability.isAvailable,
    })
    .from(staffAvailability)
    .where(
      eq(staffAvailability.staffId, user.id)
    )
    .orderBy(
      asc(staffAvailability.dayOfWeek)
    );

  const today = formatInTimeZone(
    new Date(),
    STUDIO_TIMEZONE,
    "yyyy-MM-dd"
  );

  const todayBookings = assignedBookings.filter(
    ({ booking }) =>
      formatInTimeZone(
        booking.date,
        "UTC",
        "yyyy-MM-dd"
      ) === today &&
      booking.status === "confirmed"
  );

  const upcomingBookings = assignedBookings.filter(
    ({ booking }) =>
      formatInTimeZone(
        booking.date,
        "UTC",
        "yyyy-MM-dd"
      ) >= today &&
      booking.status === "confirmed"
  );

  return {
    staff: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
    },

    todayBookings,

    upcomingBookings,

    completedCount: assignedBookings.filter(
      ({ booking }) =>
        booking.status === "completed"
    ).length,

    availability,
  };
}
