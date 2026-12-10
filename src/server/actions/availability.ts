
"use server";

import { db } from "@/db";

import {
  staffTimeOff,
  staffAvailability,
  bookings,
  services,
  engineerServices,
  users,
} from "@/db/schema";

import {
  eq,
  and,
  ne,
  sql,
  inArray,
} from "drizzle-orm";

import { revalidatePath } from "next/cache";

import {
  formatInTimeZone,
  fromZonedTime,
} from "date-fns-tz";

import { z } from "zod";

import { validateSession } from "@/lib/auth";
import { authorizeBookingAccess } from "@/lib/booking-access";

import {
  BOOKING_DURATIONS,
  bookingAvailabilitySchema,
  type BookingAvailabilityInput,
} from "@/lib/validators";

import {
  isRoomOnlyService, validEngineerRate,
} from "@/lib/booking-services";

// ─── STUDIO CONFIGURATION ──────────────────────

const STUDIO_TIMEZONE =
  process.env.STUDIO_TIMEZONE || "UTC";

const STUDIO_OPEN_TIME =
  process.env.STUDIO_OPEN_TIME || "09:00";

const STUDIO_CLOSE_TIME =
  process.env.STUDIO_CLOSE_TIME || "21:00";

const SLOT_INTERVAL_MINUTES = 60;

const RESCHEDULE_NOTICE_HOURS = 48;

// ─── TYPES ─────────────────────────────────────

type AvailableSlot = {
  time: string;
  endTime: string;
  available: boolean;
  availableEngineerIds: string[];
};

type AvailabilityResult = {
  success: boolean;
  slots: AvailableSlot[];
  error?: string;
};

// ─── TIME HELPERS ───────────────────────────────

function timeToMinutes(time: string): number {
  const value = time.trim().toUpperCase();

  const twelveHour = value.match(
    /^(\d{1,2}):(\d{2})\s*(AM|PM)$/
  );

  if (twelveHour) {
    const hours = Number(twelveHour[1]);
    const minutes = Number(twelveHour[2]);

    if (
      hours < 1 ||
      hours > 12 ||
      minutes > 59
    ) {
      return -1;
    }

    return (
      (hours % 12) * 60 +
      minutes +
      (twelveHour[3] === "PM" ? 720 : 0)
    );
  }

  const twentyFourHour = value.match(
    /^(\d{1,2}):(\d{2})$/
  );

  if (twentyFourHour) {
    const hours = Number(twentyFourHour[1]);
    const minutes = Number(twentyFourHour[2]);

    if (hours > 23 || minutes > 59) {
      return -1;
    }

    return hours * 60 + minutes;
  }

  return -1;
}

function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);

  const remainingMinutes = minutes % 60;

  return `${hours % 12 || 12}:${String(
    remainingMinutes
  ).padStart(2, "0")} ${
    hours >= 12 ? "PM" : "AM"
  }`;
}

function minutesTo24Hour(
  minutes: number
): string {
  const hours = Math.floor(minutes / 60);

  return `${String(hours).padStart(
    2,
    "0"
  )}:${String(minutes % 60).padStart(
    2,
    "0"
  )}`;
}

function getSessionDateTime(
  date: string,
  minutes: number
): Date {
  return fromZonedTime(
    `${date}T${minutesTo24Hour(minutes)}:00`,
    STUDIO_TIMEZONE
  );
}

function hasOverlap(
  firstStart: number,
  firstEnd: number,
  secondStart: number,
  secondEnd: number
): boolean {
  return (
    firstStart < secondEnd &&
    firstEnd > secondStart
  );
}

function availabilityFailure(
  error: string
): AvailabilityResult {
  return {
    success: false,
    slots: [],
    error,
  };
}

// ─── GET STAFF AVAILABILITY ────────────────────

export async function getStaffAvailabilityAction(
  staffId: string
) {
  const { user } = await validateSession();

  if (
    !user ||
    (
      user.role !== "admin" &&
      (
        user.role !== "staff" ||
        user.id !== staffId
      )
    )
  ) {
    return [];
  }

  if (
    !z.string().uuid().safeParse(staffId).success
  ) {
    return [];
  }

  return await db
    .select()
    .from(staffAvailability)
    .where(
      eq(staffAvailability.staffId, staffId)
    );
}

// ─── SAVE STAFF AVAILABILITY ────────────────────

export async function saveAvailabilityAction(
  staffId: string,
  dayOfWeek: number,
  startTime: string,
  endTime: string,
  isAvailable: boolean
) {
  try {
    const { user } = await validateSession();

    if (
      !user ||
      (
        user.role !== "admin" &&
        (
          user.role !== "staff" ||
          user.id !== staffId
        )
      )
    ) {
      return {
        success: false,
        error: "Unauthorized request.",
      };
    }

    const parsed = z.object({
      staffId: z.string().uuid(),

      dayOfWeek: z.number()
        .int()
        .min(0)
        .max(6),

      startTime: z.string().max(20),

      endTime: z.string().max(20),

      isAvailable: z.boolean(),
    }).safeParse({
      staffId,
      dayOfWeek,
      startTime,
      endTime,
      isAvailable,
    });

    if (!parsed.success) {
      return {
        success: false,
        error: "Invalid availability details.",
      };
    }

    const start = timeToMinutes(startTime);
    const end = timeToMinutes(endTime);

    if (
      isAvailable &&
      (
        start < 0 ||
        end < 0 ||
        start >= end
      )
    ) {
      return {
        success: false,
        error: "Invalid availability time range.",
      };
    }

    const [staff] = await db
      .select({
        id: users.id,
      })
      .from(users)
      .where(
        and(
          eq(users.id, staffId),
          eq(users.role, "staff")
        )
      )
      .limit(1);

    if (!staff) {
      return {
        success: false,
        error: "Staff member not found.",
      };
    }

    await db.transaction(async (tx) => {
      // Prevent simultaneous updates to
      // the same staff schedule.

      await tx.execute(
        sql`
          SELECT pg_advisory_xact_lock(
            hashtext('dhk-staff-availability'),
            hashtext(${`${staffId}:${dayOfWeek}`})
          )
        `
      );

      const [existing] = await tx
        .select()
        .from(staffAvailability)
        .where(
          and(
            eq(
              staffAvailability.staffId,
              staffId
            ),
            eq(
              staffAvailability.dayOfWeek,
              dayOfWeek
            )
          )
        )
        .limit(1);

      if (existing) {
        await tx
          .update(staffAvailability)
          .set({
            startTime,
            endTime,
            isAvailable,
          })
          .where(
            eq(
              staffAvailability.id,
              existing.id
            )
          );
      } else {
        await tx
          .insert(staffAvailability)
          .values({
            staffId,
            dayOfWeek,
            startTime,
            endTime,
            isAvailable,
          });
      }
    });

    revalidatePath("/staff/availability");

    return {
      success: true,
    };
  } catch (error) {
    console.error(
      "Save availability failed:",
      error
    );

    return {
      success: false,
      error: "Unable to save availability.",
    };
  }
}

// ─── SHARED AVAILABILITY ENGINE ─────────────────

// Internal helper only.
//
// Public booking requests cannot provide
// excludeBookingId directly.
//
// Only authenticated rescheduling requests
// can exclude an existing booking.

async function calculateAvailability(
  input: BookingAvailabilityInput,
  excludeBookingId?: string
): Promise<AvailabilityResult> {
  try {
    const parsed =
      bookingAvailabilitySchema.safeParse(input);

    if (!parsed.success) {
      return availabilityFailure(
        parsed.error.issues[0]?.message ||
          "Invalid booking selection."
      );
    }

    const {
      serviceId,
      engineerPreference,
      engineerId,
      durationMinutes,
      date,
    } = parsed.data;

    // ─── VALIDATE DATE ─────────────────────────

    const now = new Date();

    const today = formatInTimeZone(
      now,
      STUDIO_TIMEZONE,
      "yyyy-MM-dd"
    );

    if (date < today) {
      return availabilityFailure(
        "Past dates cannot be booked."
      );
    }

    const dayOfWeek = new Date(
      `${date}T00:00:00Z`
    ).getUTCDay();

    // ─── VALIDATE SERVICE ──────────────────────

    const [service] = await db
      .select()
      .from(services)
      .where(
        and(
          eq(services.id, serviceId),
          eq(services.isActive, true)
        )
      )
      .limit(1);

    if (!service) {
      return availabilityFailure(
        "Selected service is unavailable."
      );
    }

    if (
      engineerPreference === "own_engineer" &&
      !isRoomOnlyService(service.title)
    ) {
      return availabilityFailure(
        "This service requires a studio engineer."
      );
    }

    // ─── ELIGIBLE ENGINEERS ────────────────────

    let eligibleEngineerIds: string[] = [];

    if (engineerPreference !== "own_engineer") {
      const mappings = await db
        .select({
          engineerId:
            engineerServices.engineerId,
          hourlyRate: engineerServices.hourlyRate,
        })
        .from(engineerServices)
        .innerJoin(
          users,
          eq(
            engineerServices.engineerId,
            users.id
          )
        )
        .where(
          and(
            eq(
              engineerServices.serviceId,
              serviceId
            ),
            eq(
              engineerServices.isActive,
              true
            ),
            eq(users.role, "staff")
          )
        );

      eligibleEngineerIds = [
        ...new Set(
          mappings.filter(item => validEngineerRate(item.hourlyRate)).map(
            (item) => item.engineerId
          )
        ),
      ];

      if (engineerPreference === "specific") {
        if (
          !engineerId ||
          !eligibleEngineerIds.includes(
            engineerId
          )
        ) {
          return availabilityFailure(
            "Selected engineer does not offer this service."
          );
        }

        eligibleEngineerIds = [engineerId];
      }

      if (eligibleEngineerIds.length === 0) {
        return availabilityFailure(
          "No engineers are available for this service."
        );
      }
    }

    // ─── STAFF WORKING HOURS ───────────────────

    const daysOff = await db.select({ staffId: staffTimeOff.staffId }).from(staffTimeOff).where(eq(staffTimeOff.day, date));
    const offIds = new Set(daysOff.map(row => row.staffId));
    const staffSchedules =
      eligibleEngineerIds.length === 0
        ? []
        : await db
            .select()
            .from(staffAvailability)
            .where(
              and(
                inArray(
                  staffAvailability.staffId,
                  eligibleEngineerIds
                ),
                eq(
                  staffAvailability.dayOfWeek,
                  dayOfWeek
                ),
                eq(
                  staffAvailability.isAvailable,
                  true
                )
              )
            );

    // ─── EXISTING BOOKINGS ─────────────────────

    const existingBookings = await db
      .select({
        id: bookings.id,

        engineerId: bookings.engineerId,

        timeSlot: bookings.timeSlot,

        durationMinutes:
          bookings.durationMinutes,

        status: bookings.status,
      })
      .from(bookings)
      .where(
        and(
          sql`${bookings.date}::date = ${date}::date`,

          inArray(bookings.status, [
            "pending",
            "confirmed",
            "completed",
          ]),

          excludeBookingId
            ? ne(
                bookings.id,
                excludeBookingId
              )
            : undefined
        )
      );

    // Legacy bookings with unknown duration
    // block availability conservatively.

    const hasUnknownBookingRange =
      existingBookings.some(
        (booking) =>
          booking.durationMinutes === null ||
          booking.durationMinutes <= 0 ||
          timeToMinutes(booking.timeSlot) < 0
      );

    // ─── STUDIO OPERATING HOURS ────────────────

    const studioOpen = timeToMinutes(
      STUDIO_OPEN_TIME
    );

    const studioClose = timeToMinutes(
      STUDIO_CLOSE_TIME
    );

    if (
      studioOpen < 0 ||
      studioClose < 0 ||
      studioOpen >= studioClose
    ) {
      return availabilityFailure(
        "Studio operating hours are not configured correctly."
      );
    }

    // ─── GENERATE TIME SLOTS ───────────────────

    const slots: AvailableSlot[] = [];

    for (
      let start = studioOpen;
      start + durationMinutes <= studioClose;
      start += SLOT_INTERVAL_MINUTES
    ) {
      const end = start + durationMinutes;

      const sessionDateTime =
        getSessionDateTime(date, start);

      const isPastTime =
        Number.isNaN(
          sessionDateTime.getTime()
        ) ||
        sessionDateTime.getTime() <=
          now.getTime();

      // Single-studio assumption:
      // any overlapping active booking
      // blocks the studio.

      const studioConflict =
        hasUnknownBookingRange ||
        existingBookings.some((booking) => {
          const bookingStart =
            timeToMinutes(
              booking.timeSlot
            );

          const bookingEnd =
            bookingStart +
            (booking.durationMinutes ?? 0);

          return hasOverlap(
            start,
            end,
            bookingStart,
            bookingEnd
          );
        });

      // Own engineer only requires
      // studio availability.

      if (
        engineerPreference === "own_engineer"
      ) {
        slots.push({
          time: minutesToTime(start),

          endTime: minutesToTime(end),

          available:
            !isPastTime &&
            !studioConflict,

          availableEngineerIds: [],
        });

        continue;
      }

      // Check full session against
      // engineer working hours.

      const availableEngineerIds =
        eligibleEngineerIds.filter((id) => {
          if (offIds.has(id)) return false;
          const withinWorkingHours =
            staffSchedules.some(
              (schedule) => {
                if (
                  schedule.staffId !== id
                ) {
                  return false;
                }

                const scheduleStart =
                  timeToMinutes(
                    schedule.startTime
                  );

                const scheduleEnd =
                  timeToMinutes(
                    schedule.endTime
                  );

                return (
                  scheduleStart >= 0 &&
                  scheduleEnd >= 0 &&
                  start >= scheduleStart &&
                  end <= scheduleEnd
                );
              }
            );

          if (!withinWorkingHours) {
            return false;
          }

          const engineerConflict =
            existingBookings.some(
              (booking) => {
                if (
                  booking.engineerId !== id
                ) {
                  return false;
                }

                const bookingStart =
                  timeToMinutes(
                    booking.timeSlot
                  );

                const bookingEnd =
                  bookingStart +
                  (
                    booking.durationMinutes ??
                    0
                  );

                return hasOverlap(
                  start,
                  end,
                  bookingStart,
                  bookingEnd
                );
              }
            );

          return !engineerConflict;
        });

      const available =
        !isPastTime &&
        !studioConflict &&
        availableEngineerIds.length > 0;

      slots.push({
        time: minutesToTime(start),

        endTime: minutesToTime(end),

        available,

        availableEngineerIds: available
          ? availableEngineerIds
          : [],
      });
    }

    return {
      success: true,
      slots,
    };
  } catch (error) {
    console.error(
      "Booking availability error:",
      error
    );

    return availabilityFailure(
      "Unable to load available time slots. Please try again."
    );
  }
}

// ─── PUBLIC BOOKING AVAILABILITY ────────────────

// Existing booking-client.tsx and booking.ts
// continue using this action unchanged.

export async function getBookingAvailabilityAction(
  input: BookingAvailabilityInput
): Promise<AvailabilityResult> {
  return calculateAvailability(input);
}

// ─── RESCHEDULING AVAILABILITY ──────────────────

export async function getRescheduleAvailabilityAction(
  bookingId: string,
  newDate: string
): Promise<AvailabilityResult> {
  try {
    // 1. Validate input.

    const parsed = z.object({
      bookingId: z.string().uuid(),

      newDate: z.string().regex(
        /^\d{4}-\d{2}-\d{2}$/,
        "Invalid date format."
      ),
    }).safeParse({
      bookingId,
      newDate,
    });

    if (!parsed.success) {
      return availabilityFailure(
        "Invalid rescheduling details."
      );
    }

    if (!(await authorizeBookingAccess(bookingId)).authorized) {
      return availabilityFailure("Verify your booking to continue.");
    }

    // 3. Retrieve existing booking.

    const [booking] = await db
      .select()
      .from(bookings)
      .where(
        eq(bookings.id, bookingId)
      )
      .limit(1);

    if (!booking) {
      return availabilityFailure(
        "Booking not found."
      );
    }

    // 4. Verify ownership.

    if (
      !(await authorizeBookingAccess(bookingId)).authorized
    ) {
      return availabilityFailure(
        "Booking not found."
      );
    }

    // 5. Validate booking status.

    if (booking.status !== "confirmed") {
      return availabilityFailure(
        "Only confirmed bookings can be rescheduled."
      );
    }

    // 6. Validate original session duration.

    if (
      booking.durationMinutes === null ||
      !Number.isInteger(
        booking.durationMinutes
      ) ||
      booking.durationMinutes <= 0
    ) {
      return availabilityFailure(
        "This booking requires manual rescheduling. Please contact the studio."
      );
    }

    // 7. Validate engineer preference.

    if (
      booking.engineerPreference !== "specific" &&
      booking.engineerPreference !== "no_preference" &&
      booking.engineerPreference !== "own_engineer"
    ) {
      return availabilityFailure(
        "Please contact the studio to reschedule this older booking."
      );
    }

    if (
      booking.engineerPreference === "specific" &&
      !booking.engineerId
    ) {
      return availabilityFailure(
        "The assigned engineer is unavailable."
      );
    }

    // 8. Validate original session time.

    const originalDate =
      formatInTimeZone(
        booking.date,
        "UTC",
        "yyyy-MM-dd"
      );

    const originalStart =
      timeToMinutes(
        booking.timeSlot
      );

    if (originalStart < 0) {
      return availabilityFailure(
        "Original booking time is invalid."
      );
    }

    const originalDateTime =
      getSessionDateTime(
        originalDate,
        originalStart
      );

    if (
      Number.isNaN(
        originalDateTime.getTime()
      )
    ) {
      return availabilityFailure(
        "Original session date is invalid."
      );
    }

    // 9. Enforce 48-hour notice policy.

    const hoursUntilSession =
      (
        originalDateTime.getTime() -
        Date.now()
      ) /
      (1000 * 60 * 60);

    if (
      hoursUntilSession <
      RESCHEDULE_NOTICE_HOURS
    ) {
      return availabilityFailure(
        "Reschedules must be made at least 48 hours in advance."
      );
    }

    // 10. Build availability request from
    // trusted database booking details.

    const availabilityInput = {
      serviceId: booking.serviceId,

      engineerPreference:
        booking.engineerPreference,

      engineerId:
        booking.engineerPreference === "specific"
          ? booking.engineerId
          : null,

      durationMinutes:
        booking.durationMinutes,

      date: newDate,
    };

    // Validate before calling shared helper.

    const validatedInput =
      bookingAvailabilitySchema.safeParse(
        availabilityInput
      );

    if (!validatedInput.success) {
      return availabilityFailure(
        "Invalid session details. Please contact the studio."
      );
    }

    // 11. Exclude only the authenticated
    // customer's original booking.

    const result =
      await calculateAvailability(
        validatedInput.data,
        booking.id
      );

    if (!result.success) {
      return result;
    }

    // 12. Disable the original start time.
    // Customer must select a different session.

    if (newDate === originalDate) {
      return {
        success: true,

        slots: result.slots.map((slot) => {
          const isOriginalTime =
            timeToMinutes(slot.time) ===
            originalStart;

          if (isOriginalTime) {
            return {
              ...slot,

              available: false,

              availableEngineerIds: [],
            };
          }

          return slot;
        }),
      };
    }

    return result;
  } catch (error) {
    console.error(
      "Reschedule availability failed:",
      error
    );

    return availabilityFailure(
      "Unable to load rescheduling availability."
    );
  }
}

// Public preview: earliest minimum-duration session, within the next 30 days.
// Read-only, batched queries; never exposes private booking or schedule data.
export async function getNextAvailableSessionsAction(): Promise<Record<string, string | null> | null> {
  try {
    const now = new Date();
    const today = formatInTimeZone(now, STUDIO_TIMEZONE, "yyyy-MM-dd");
    const dates = Array.from({ length: 30 }, (_, i) => {
      const day = new Date(`${today}T00:00:00Z`);
      day.setUTCDate(day.getUTCDate() + i);
      return day.toISOString().slice(0, 10);
    });
    const duration = Math.min(...BOOKING_DURATIONS);
    const open = timeToMinutes(STUDIO_OPEN_TIME);
    const close = timeToMinutes(STUDIO_CLOSE_TIME);
    if (open < 0 || close <= open) return null;
    const mappings = await db.select({ id: engineerServices.engineerId, rate: engineerServices.hourlyRate })
      .from(engineerServices)
      .innerJoin(users, eq(users.id, engineerServices.engineerId))
      .innerJoin(services, eq(services.id, engineerServices.serviceId))
      .where(and(eq(users.role, "staff"), eq(services.isActive, true), eq(engineerServices.isActive, true)));
    const ids = [...new Set(mappings.filter(m => validEngineerRate(m.rate)).map(m => m.id))];
    const result: Record<string, string | null> = Object.fromEntries(ids.map(id => [id, null]));
    if (!ids.length) return result;
    const [schedules, off, reservations] = await Promise.all([
      db.select().from(staffAvailability).where(and(inArray(staffAvailability.staffId, ids), eq(staffAvailability.isAvailable, true))),
      db.select({id: staffTimeOff.staffId, day: staffTimeOff.day}).from(staffTimeOff).where(and(inArray(staffTimeOff.staffId, ids), inArray(staffTimeOff.day, dates))),
      db.select({day: sql<string>`(${bookings.date}::date)::text`, time: bookings.timeSlot, duration: bookings.durationMinutes}).from(bookings).where(and(sql`${bookings.date}::date BETWEEN ${dates[0]}::date AND ${dates[dates.length - 1]}::date`, inArray(bookings.status, ["pending", "confirmed", "completed"]))),
    ]);
    for (const date of dates) {
      const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
      const busy = reservations.filter(r => r.day === date);
      if (busy.some(r => r.duration === null || r.duration <= 0 || timeToMinutes(r.time) < 0)) continue;
      for (let start = open; start + duration <= close; start += SLOT_INTERVAL_MINUTES) {
        const end = start + duration;
        const instant = getSessionDateTime(date, start);
        if (!Number.isFinite(instant.getTime()) || instant <= now) continue;
        if (busy.some(r => hasOverlap(start, end, timeToMinutes(r.time), timeToMinutes(r.time) + (r.duration ?? 0)))) continue;
        for (const id of ids) {
          if (result[id] || off.some(r => r.id === id && r.day === date)) continue;
          if (!schedules.some(r => r.staffId === id && r.dayOfWeek === weekday && timeToMinutes(r.startTime) >= 0 && start >= timeToMinutes(r.startTime) && end <= timeToMinutes(r.endTime))) continue;
          result[id] = `${formatInTimeZone(instant, STUDIO_TIMEZONE, "EEE, MMM d")} · ${minutesToTime(start)}`;
        }
        if (ids.every(id => result[id] !== null)) return result;
      }
    }
    return result;
  } catch (error) {
    console.error("Next availability preview failed:", error);
    return null;
  }
}
