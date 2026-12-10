"use server";

import { db } from "@/db";

import {
  staffTimeOff,
  bookings,
  services,
  engineerServices,
  staffAvailability,
  users,
} from "@/db/schema";

import {
  eq,
  and,
  inArray,
  ne,
  sql,
} from "drizzle-orm";

import { revalidatePath } from "next/cache";

import { authorizeBookingAccess } from "@/lib/booking-access";

import {
  fromZonedTime,
  formatInTimeZone,
} from "date-fns-tz";

import { z } from "zod";

// ─── CONFIGURATION ─────────────────────────────

const STUDIO_TIMEZONE =
  process.env.STUDIO_TIMEZONE || "UTC";

const STUDIO_OPEN_TIME =
  process.env.STUDIO_OPEN_TIME || "09:00";

const STUDIO_CLOSE_TIME =
  process.env.STUDIO_CLOSE_TIME || "21:00";

const RESCHEDULE_NOTICE_HOURS = 48;

const SLOT_INTERVAL_MINUTES = 60;

// ─── INPUT VALIDATION ──────────────────────────

const rescheduleSchema = z.object({
  bookingId: z.string().uuid(),

  newDate: z.string().min(10),

  newTimeSlot: z.string().trim().min(1),
});

// ─── TIME HELPERS ──────────────────────────────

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

function normalizeDate(
  value: string
): string | null {
  // Supports date-only values and the existing
  // My Booking page's ISO date format.

  const date = value.slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }

  const parsed = new Date(
    `${date}T00:00:00Z`
  );

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    return null;
  }

  return date;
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

// ─── RESCHEDULE BOOKING ─────────────────────────

export async function rescheduleBookingAction(
  bookingId: string,
  newDate: string,
  newTimeSlot: string
) {
  try {
    // 1. Validate request.

    const parsed = rescheduleSchema.safeParse({
      bookingId,
      newDate,
      newTimeSlot,
    });

    if (!parsed.success) {
      return {
        success: false,
        error: "Invalid rescheduling details.",
      };
    }

    // 2. Verify authenticated user.

    if (!(await authorizeBookingAccess(bookingId)).authorized) {
      return { success: false, error: "Verify your booking to continue." };
    }

    // 3. Normalize requested date and time.

    const requestedDate =
      normalizeDate(newDate);

    const requestedStart =
      timeToMinutes(newTimeSlot);

    if (
      !requestedDate ||
      requestedStart < 0
    ) {
      return {
        success: false,
        error: "Invalid date or time.",
      };
    }

    const normalizedTimeSlot =
      minutesToTime(requestedStart);

    // 4. Validate studio operating hours.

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
      return {
        success: false,
        error:
          "Studio operating hours are not configured correctly.",
      };
    }

    // Match the booking availability interval.

    if (
      requestedStart < studioOpen ||
      (requestedStart - studioOpen) %
        SLOT_INTERVAL_MINUTES !== 0
    ) {
      return {
        success: false,
        error: "Invalid session time.",
      };
    }

    // 5. Prevent past bookings.

    const requestedDateTime =
      getSessionDateTime(
        requestedDate,
        requestedStart
      );

    if (
      Number.isNaN(
        requestedDateTime.getTime()
      ) ||
      requestedDateTime.getTime() <= Date.now()
    ) {
      return {
        success: false,
        error:
          "Please select a future date and time.",
      };
    }

    // 6. Find original booking.

    const [originalBooking] = await db
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .limit(1);

    if (!originalBooking) {
      return {
        success: false,
        error: "Booking not found.",
      };
    }

    // Only the booking owner or an admin
    // can reschedule a booking.

    if (
      !(await authorizeBookingAccess(bookingId)).authorized
    ) {
      return {
        success: false,
        error: "Booking not found.",
      };
    }

    const originalDate = formatInTimeZone(
      originalBooking.date,
      "UTC",
      "yyyy-MM-dd"
    );

    // 7. Perform rescheduling atomically.

    const result = await db.transaction(
      async (tx) => {
        // Use the same date-based advisory lock
        // as createBookingAction.
        //
        // Lock both dates in consistent order
        // to avoid deadlocks.

        const datesToLock = [
          ...new Set([
            originalDate,
            requestedDate,
          ]),
        ].sort();

        for (const date of datesToLock) {
          await tx.execute(
            sql`
              SELECT pg_advisory_xact_lock(
                hashtext('dhk-studio-booking'),
                hashtext(${date})
              )
            `
          );
        }

        // Reload and lock the booking.

        const [booking] = await tx
          .select()
          .from(bookings)
          .where(eq(bookings.id, bookingId))
          .for("update")
          .limit(1);

        if (!booking) {
          return {
            success: false,
            error: "Booking not found.",
          };
        }

        if (
          !(await authorizeBookingAccess(bookingId)).authorized
        ) {
          return {
            success: false,
            error: "Booking not found.",
          };
        }

        const currentBookingDate =
          formatInTimeZone(
            booking.date,
            "UTC",
            "yyyy-MM-dd"
          );

        if (
          currentBookingDate !== originalDate
        ) {
          return {
            success: false,
            error:
              "This booking has changed. Please refresh and try again.",
          };
        }

        // Only confirmed bookings
        // can be rescheduled.

        if (booking.status !== "confirmed") {
          return {
            success: false,
            error:
              "Only confirmed bookings can be rescheduled.",
          };
        }

        // 8. Validate original duration.

        const durationMinutes =
          booking.durationMinutes;

        if (
          durationMinutes === null ||
          !Number.isInteger(durationMinutes) ||
          durationMinutes <= 0
        ) {
          return {
            success: false,
            error:
              "This booking requires manual rescheduling. Please contact the studio.",
          };
        }

        // 9. Check original session time
        // against the 48-hour policy.

        const originalStart =
          timeToMinutes(booking.timeSlot);

        if (originalStart < 0) {
          return {
            success: false,
            error:
              "Original booking time is invalid.",
          };
        }

        const originalSessionDateTime =
          getSessionDateTime(
            currentBookingDate,
            originalStart
          );

        const hoursUntilSession =
          (
            originalSessionDateTime.getTime() -
            Date.now()
          ) /
          (1000 * 60 * 60);

        if (
          hoursUntilSession <
          RESCHEDULE_NOTICE_HOURS
        ) {
          return {
            success: false,
            error:
              "Reschedules must be made at least 48 hours in advance.",
          };
        }

        // 10. Validate complete session duration.

        const requestedEnd =
          requestedStart + durationMinutes;

        if (
          requestedStart < studioOpen ||
          requestedEnd > studioClose
        ) {
          return {
            success: false,
            error:
              "The complete session must fit within studio operating hours.",
          };
        }

        // Reject unchanged date and time.

        if (
          currentBookingDate === requestedDate &&
          originalStart === requestedStart
        ) {
          return {
            success: false,
            error:
              "Please select a different date or time.",
          };
        }

        // 11. Check service availability.

        const [service] = await tx
          .select()
          .from(services)
          .where(
            and(
              eq(
                services.id,
                booking.serviceId
              ),
              eq(services.isActive, true)
            )
          )
          .limit(1);

        if (!service) {
          return {
            success: false,
            error:
              "This service is currently unavailable. Please contact the studio.",
          };
        }

        // 12. Check overlapping bookings.
        //
        // Exclude the current booking so it
        // does not conflict with itself.

        const existingBookings = await tx
          .select({
            id: bookings.id,

            timeSlot: bookings.timeSlot,

            durationMinutes:
              bookings.durationMinutes,
          })
          .from(bookings)
          .where(
            and(
              ne(bookings.id, bookingId),

              sql`${bookings.date}::date = ${requestedDate}::date`,

              inArray(bookings.status, [
                "pending",
                "confirmed",
                "completed",
              ])
            )
          );

        const studioConflict =
          existingBookings.some((existing) => {
            const existingStart =
              timeToMinutes(
                existing.timeSlot
              );

            // Legacy booking with unknown
            // duration: block conservatively.

            if (
              existingStart < 0 ||
              existing.durationMinutes === null ||
              existing.durationMinutes <= 0
            ) {
              return true;
            }

            const existingEnd =
              existingStart +
              existing.durationMinutes;

            return hasOverlap(
              requestedStart,
              requestedEnd,
              existingStart,
              existingEnd
            );
          });

        if (studioConflict) {
          return {
            success: false,
            error:
              "The studio is unavailable during the selected session.",
          };
        }

        // 13. Resolve engineer availability.

        let assignedEngineerId =
          booking.engineerId;

        if (
          booking.engineerPreference ===
          "own_engineer"
        ) {
          // No studio engineer required.

          assignedEngineerId = null;
        } else {
          // Validate engineer preference
          // for non-legacy bookings.

          if (
            booking.engineerPreference !==
              "specific" &&
            booking.engineerPreference !==
              "no_preference"
          ) {
            return {
              success: false,
              error:
                "Please contact the studio to reschedule this older booking.",
            };
          }

          // Find active engineers offering
          // the selected service.

          const mappings = await tx
            .select({
              engineerId:
                engineerServices.engineerId,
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
                  booking.serviceId
                ),
                eq(
                  engineerServices.isActive,
                  true
                ),
                eq(users.role, "staff")
              )
            );

          let eligibleEngineerIds = [
            ...new Set(
              mappings.map(
                (item) => item.engineerId
              )
            ),
          ];

          // Specific Engineer:
          // Keep the original engineer.

          if (
            booking.engineerPreference ===
            "specific"
          ) {
            if (
              !booking.engineerId ||
              !eligibleEngineerIds.includes(
                booking.engineerId
              )
            ) {
              return {
                success: false,
                error:
                  "Your selected engineer is unavailable.",
              };
            }

            eligibleEngineerIds = [
              booking.engineerId,
            ];
          }

          if (
            eligibleEngineerIds.length === 0
          ) {
            return {
              success: false,
              error:
                "No eligible engineer is available.",
            };
          }

          const dayOfWeek = new Date(
            `${requestedDate}T00:00:00Z`
          ).getUTCDay();

          // Fetch staff working hours.

          const schedules = await tx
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

          const daysOff = await tx.select({ staffId: staffTimeOff.staffId }).from(staffTimeOff).where(eq(staffTimeOff.day, requestedDate));
          const offIds = new Set(daysOff.map(row => row.staffId));
          const availableEngineerIds =
            eligibleEngineerIds.filter(id => !offIds.has(id)).filter(
              (engineerId) =>
                schedules.some((schedule) => {
                  if (
                    schedule.staffId !==
                    engineerId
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
                    requestedStart >=
                      scheduleStart &&
                    requestedEnd <= scheduleEnd
                  );
                })
            );

          if (
            availableEngineerIds.length === 0
          ) {
            return {
              success: false,
              error:
                "No engineer is available for the complete session.",
            };
          }

          // Prefer the original engineer.
          // No Preference bookings may use
          // another eligible engineer.

          assignedEngineerId =
            booking.engineerId &&
            availableEngineerIds.includes(
              booking.engineerId
            )
              ? booking.engineerId
              : [...availableEngineerIds]
                  .sort()[0];
        }

        // 14. Final past-time check.

        if (
          requestedDateTime.getTime() <=
          Date.now()
        ) {
          return {
            success: false,
            error:
              "The selected session time has passed.",
          };
        }

        // 15. Update booking.
        //
        // Preserve existing pricing, deposit,
        // duration and payment records.

        await tx
          .update(bookings)
          .set({
            date: new Date(
              `${requestedDate}T00:00:00Z`
            ),

            timeSlot: normalizedTimeSlot,

            engineerId: assignedEngineerId,
          })
          .where(
            eq(bookings.id, bookingId)
          );

        return {
          success: true,

          data: {
            bookingId,

            referenceCode:
              booking.referenceCode,

            date: requestedDate,

            timeSlot: normalizedTimeSlot,

            durationMinutes,

            engineerId: assignedEngineerId,
          },
        };
      }
    );

    if (result.success) {
      revalidatePath("/my-booking");
      revalidatePath("/admin/bookings");
      revalidatePath("/staff/bookings");
      revalidatePath("/booking");
    }

    return result;
  } catch (error) {
    console.error(
      "Booking rescheduling failed:",
      error
    );

    return {
      success: false,
      error:
        "Failed to reschedule. Please try again.",
    };
  }
}
