"use server";

import { db } from "@/db";

import {
  staffTimeOff,
  bookings,
  users,
  services,
  bookingAddOns,
  addOns,
  promoCodes,
  engineerServices,
  payments,
} from "@/db/schema";

import { createBookingSchema } from "@/lib/validators";
import { generateBookingReference } from "@/lib/utils";
import { isRoomOnlyService, STUDIO_FEE, validEngineerRate, choosePricedEngineer } from "@/lib/booking-services";

import {
  getBookingAvailabilityAction,
} from "@/server/actions/availability";

import { eq, and, inArray, sql } from "drizzle-orm";

import { stripe } from "@/lib/stripe";

// ─── BOOKING CONFIGURATION ──────────────────────

const DEPOSIT_PERCENT = 50;

const CURRENCY = "usd";

// ─── CREATE BOOKING ─────────────────────────────

export async function createBookingAction(
  formData: unknown
) {
  try {
    if (process.env.BOOKING_CHECKOUT_ENABLED !== "true") {
      return {
        success: false,
        error: "Online booking payments are temporarily unavailable.",
      };
    }

    // 1. Validate customer input.

    const parsed =
      createBookingSchema.safeParse(formData);

    if (!parsed.success) {
      return {
        success: false,
        error:
          parsed.error.issues[0]?.message ||
          "Invalid booking details.",
      };
    }

    const {
      serviceId,
      engineerPreference,
      engineerId,
      durationMinutes,
      date,
      timeSlot,
      firstName,
      lastName,
      email,
      phone,
      guestCount,
      ownEngineerName,
      notes,
      addOnIds,
      promoCode,
    } = parsed.data;

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(
        /\/$/,
        ""
      );

    if (!appUrl) {
      return {
        success: false,
        error: "Payment configuration is unavailable.",
      };
    }

    // 2. Validate service.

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
      return {
        success: false,
        error: "Selected service is unavailable.",
      };
    }

    // 3. Validate Own Engineer selection.

    if (
      engineerPreference === "own_engineer" &&
      !isRoomOnlyService(service.title)
    ) {
      return {
        success: false,
        error:
          "Please select a studio-only service.",
      };
    }

    // 4. Validate availability.

    const availability =
      await getBookingAvailabilityAction({
        serviceId,
        engineerPreference,
        engineerId: engineerId ?? null,
        durationMinutes,
        date,
      });

    if (!availability.success) {
      return {
        success: false,
        error:
          availability.error ||
          "Unable to verify availability.",
      };
    }

    const normalizedTimeSlot = timeSlot
      .trim()
      .replace(/^0/, "");

    const selectedSlot = availability.slots.find(
      (slot) =>
        slot.time === normalizedTimeSlot &&
        slot.available
    );

    if (!selectedSlot) {
      return {
        success: false,
        error:
          "This time slot is no longer available. Please select another time.",
      };
    }

    // 5. Resolve engineer and hourly rate.

    let assignedEngineerId: string | null = null;

    let hourlyRate = service.price;

    if (engineerPreference === "specific") {
      if (
        !engineerId ||
        !selectedSlot.availableEngineerIds.includes(
          engineerId
        )
      ) {
        return {
          success: false,
          error:
            "Selected engineer is unavailable.",
        };
      }

      const [mapping] = await db
        .select()
        .from(engineerServices)
        .where(
          and(
            eq(
              engineerServices.engineerId,
              engineerId
            ),
            eq(
              engineerServices.serviceId,
              serviceId
            ),
            eq(
              engineerServices.isActive,
              true
            )
          )
        )
        .limit(1);

      if (!mapping) {
        return {
          success: false,
          error:
            "Selected engineer does not offer this service.",
        };
      }

      assignedEngineerId = engineerId;

      hourlyRate = validEngineerRate(mapping.hourlyRate) ? STUDIO_FEE + mapping.hourlyRate : 0;
    }

    // No Preference:
    // Assign an eligible available engineer.
    // Select the lowest valid rate among available engineers.

    if (
      engineerPreference === "no_preference"
    ) {
      const mappings = await db.select().from(engineerServices).where(and(eq(engineerServices.serviceId, serviceId), eq(engineerServices.isActive, true)));
      const mapping = choosePricedEngineer(mappings, serviceId, selectedSlot.availableEngineerIds);
      assignedEngineerId = mapping?.engineerId ?? null;

      if (!assignedEngineerId) {
        return {
          success: false,
          error:
            "No engineer is available for this session.",
        };
      }

      hourlyRate = STUDIO_FEE + (mapping?.hourlyRate ?? 0);
    }

    // Own Engineer:
    // Customer pays for studio space only.

    if (
      engineerPreference === "own_engineer"
    ) {
      assignedEngineerId = null;

      hourlyRate = STUDIO_FEE;
    }

    if (
      !Number.isInteger(hourlyRate) ||
      hourlyRate <= 0
    ) {
      return {
        success: false,
        error:
          "Invalid service pricing configuration.",
      };
    }

    // 6. Calculate duration-based price.
    // All prices are stored in cents.

    const sessionPrice = Math.round(
      (hourlyRate * durationMinutes) / 60
    );

    // 7. Validate selected add-ons.

    const selectedAddOns =
      addOnIds.length > 0
        ? await db
            .select()
            .from(addOns)
            .where(
              and(
                inArray(addOns.id, addOnIds),
                eq(addOns.isActive, true)
              )
            )
        : [];

    if (
      selectedAddOns.length !== addOnIds.length
    ) {
      return {
        success: false,
        error:
          "One or more selected add-ons are unavailable.",
      };
    }

    if (
      selectedAddOns.some(
        (item) =>
          !Number.isInteger(item.price) ||
          item.price < 0
      )
    ) {
      return {
        success: false,
        error: "Invalid add-on pricing.",
      };
    }

    const addOnsTotal = selectedAddOns.reduce(
      (sum, item) => sum + item.price,
      0
    );

    const subtotal =
      sessionPrice + addOnsTotal;

    // 8. Validate and apply promo code.

    let discountAmount = 0;

    if (promoCode) {
      const [promo] = await db
        .select()
        .from(promoCodes)
        .where(
          and(
            eq(
              promoCodes.code,
              promoCode.toUpperCase()
            ),
            eq(
              promoCodes.isActive,
              true
            )
          )
        )
        .limit(1);

      if (!promo) {
        return {
          success: false,
          error:
            "This promo code is invalid or inactive.",
        };
      }

      if (
        promo.discountPercent < 0 ||
        promo.discountPercent > 100
      ) {
        return {
          success: false,
          error:
            "Invalid promo discount configuration.",
        };
      }

      discountAmount = Math.round(
        subtotal *
          (promo.discountPercent / 100)
      );
    }

    // 9. Calculate final payment amounts.

    const totalPrice =
      subtotal - discountAmount;

    const depositAmount = Math.round(
      totalPrice * (DEPOSIT_PERCENT / 100)
    );

    const remainingBalance =
      totalPrice - depositAmount;

    if (parsed.data.expectedTotalPrice !== totalPrice || parsed.data.expectedHourlyRate !== hourlyRate) {
      return { success: false, error: "Pricing has changed. Refresh the booking page and review the new price." };
    }

    // Stripe minimum USD payment is $0.50.

    if (
      !Number.isSafeInteger(totalPrice) ||
      totalPrice > 2147483647 ||
      depositAmount < 50
    ) {
      return {
        success: false,
        error:
          "The booking deposit is outside the supported payment range.",
      };
    }

    // 10. Create booking inside a transaction.

    const booking = await db.transaction(
      async (tx) => {
        // Serialize booking creation for this date.
        // This prevents two requests from reserving
        // overlapping sessions through this action.

        await tx.execute(
          sql`
            SELECT pg_advisory_xact_lock(
              hashtext('dhk-studio-booking'),
              hashtext(${date})
            )
          `
        );

        if (assignedEngineerId) {
          const [off] = await tx.select({ id: staffTimeOff.id }).from(staffTimeOff).where(and(eq(staffTimeOff.staffId, assignedEngineerId), eq(staffTimeOff.day, date))).limit(1);
          if (off) throw new Error("Engineer is no longer available. Please select another session.");
        }
        // Recheck active bookings after acquiring
        // the transaction lock.

        const existingBookings = await tx
          .select({
            timeSlot: bookings.timeSlot,
            durationMinutes:
              bookings.durationMinutes,
          })
          .from(bookings)
          .where(
            and(
              sql`${bookings.date}::date = ${date}::date`,
              inArray(bookings.status, [
                "pending",
                "confirmed",
                "completed",
              ])
            )
          );

        function toMinutes(
          value: string
        ): number {
          const match = value
            .trim()
            .toUpperCase()
            .match(
              /^(\d{1,2}):(\d{2})\s*(AM|PM)$/
            );

          if (!match) return -1;

          const hours = Number(match[1]);
          const minutes = Number(match[2]);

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
            (match[3] === "PM" ? 720 : 0)
          );
        }

        const requestedStart =
          toMinutes(normalizedTimeSlot);

        const requestedEnd =
          requestedStart + durationMinutes;

        if (requestedStart < 0) {
          throw new Error(
            "INVALID_TIME_SLOT"
          );
        }

        const hasConflict =
          existingBookings.some((existing) => {
            const existingStart =
              toMinutes(existing.timeSlot);

            // Legacy bookings without a known
            // duration are handled conservatively.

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

            return (
              requestedStart < existingEnd &&
              requestedEnd > existingStart
            );
          });

        if (hasConflict) {
          throw new Error(
            "BOOKING_CONFLICT"
          );
        }

        // Find or create customer.

        await tx
          .insert(users)
          .values({
            email,
            firstName,
            lastName,
            phone: phone || null,
            role: "customer",
          })
          .onConflictDoNothing({
            target: users.email,
          });

        const [customer] = await tx
          .select({
            id: users.id,
          })
          .from(users)
          .where(eq(users.email, email))
          .limit(1);

        if (!customer) {
          throw new Error(
            "CUSTOMER_CREATION_FAILED"
          );
        }

        // Allocate the discounted total proportionally, in integer cents.
        // Add-ons are a separate bucket; these are quoted shares, not payouts.
        const studioGross = Math.round(STUDIO_FEE * durationMinutes / 60);
        const engineerGross = sessionPrice - studioGross;
        const studioShare = Math.floor(totalPrice * (studioGross / subtotal));
        const engineerShare = Math.floor(totalPrice * (engineerGross / subtotal));
        const addOnShare = Math.floor(totalPrice * (addOnsTotal / subtotal));
        const remainder = totalPrice - studioShare - engineerShare - addOnShare;

        // Save booking.

        const [createdBooking] = await tx
          .insert(bookings)
          .values({
            referenceCode:
              generateBookingReference(),

            customerId: customer.id,

            serviceId: service.id,

            engineerId: assignedEngineerId,

            engineerPreference,

            date: new Date(
              `${date}T00:00:00Z`
            ),

            timeSlot: normalizedTimeSlot,

            durationMinutes,

            hourlyRate,
            studioShare: studioShare + remainder,
            engineerShare,
            addOnShare,
            pricingEngineerId: assignedEngineerId,

            guestCount,

            ownEngineerName:
              engineerPreference ===
              "own_engineer"
                ? ownEngineerName || null
                : null,

            notes: notes || null,

            status: "pending",

            totalPrice,

            depositPaid: 0,
          })
          .returning();

        // Save add-on prices at booking time.

        if (selectedAddOns.length > 0) {
          await tx
            .insert(bookingAddOns)
            .values(
              selectedAddOns.map((item) => ({
                bookingId: createdBooking.id,

                addOnId: item.id,

                priceAtBooking: item.price,
              }))
            );
        }

        return createdBooking;
      }
    );

    // 11. Create Stripe Checkout Session.

    let checkoutSession;

    try {
      checkoutSession =
        await stripe.checkout.sessions.create(
          {
            customer_email: email,

            line_items: [
              {
                price_data: {
                  currency: CURRENCY,

                  product_data: {
                    name: `Deposit for ${service.title}`,

                    description:
                      `Booking Ref: ${booking.referenceCode}` +
                      ` | ${durationMinutes / 60} hour(s)` +
                      ` | ${date}` +
                      ` | ${normalizedTimeSlot}`,
                  },

                  unit_amount: depositAmount,
                },

                quantity: 1,
              },
            ],

            mode: "payment",

            // Checkout expires after 30 minutes.

            expires_at:
              Math.floor(Date.now() / 1000) +
              31 * 60,

            client_reference_id:
              booking.referenceCode,

            metadata: {
              bookingId: booking.id,

              referenceCode:
                booking.referenceCode,

              serviceId,

              engineerId:
                assignedEngineerId || "",

              engineerPreference,

              durationMinutes:
                String(durationMinutes),

              totalPrice:
                String(totalPrice),

              depositAmount:
                String(depositAmount),

              remainingBalance:
                String(remainingBalance),
            },

            success_url:
              `${appUrl}/booking/success` +
              `?session_id={CHECKOUT_SESSION_ID}`,

            cancel_url:
              `${appUrl}/booking?cancelled=true`,
          },
          {
            idempotencyKey:
              `booking-checkout-${booking.id}`,
          }
        );
    } catch (stripeError) {
      console.error(
        "Stripe checkout creation failed:",
        stripeError
      );

      // Keep the reservation pending until
      // payment state can be reconciled.
      // A network error does not guarantee
      // Stripe failed to create the session.

      return {
        success: false,
        error:
          "Unable to initialize payment. Please contact the studio before retrying.",
      };
    }

    // Persist the Stripe session without overwriting webhook updates.
    await db.transaction(async (tx) => {
      await tx.execute(sql`
        SELECT pg_advisory_xact_lock(
          hashtext('dhk-stripe-payment'),
          hashtext(${booking.id})
        )
      `);

      const [existingPayment] = await tx
        .select()
        .from(payments)
        .where(eq(payments.stripeSessionId, checkoutSession.id))
        .limit(1);

      if (existingPayment) {
        if (existingPayment.bookingId !== booking.id ||
            existingPayment.amount !== depositAmount) {
          throw new Error("Stripe session payment mismatch.");
        }
        return;
      }

      await tx.insert(payments).values({
        bookingId: booking.id,
        stripeSessionId: checkoutSession.id,
        amount: depositAmount,
        status: "pending",
      });
    });

    if (!checkoutSession.url) {
      return {
        success: false,
        error:
          "Payment checkout is unavailable. Please contact the studio.",
      };
    }

    // 12. Return checkout details.

    return {
      success: true,

      checkoutUrl: checkoutSession.url,

      bookingId: booking.id,

      referenceCode: booking.referenceCode,

      pricing: {
        hourlyRate,

        durationMinutes,

        sessionPrice,

        addOnsTotal,

        subtotal,

        discountAmount,

        totalPrice,

        depositAmount,

        remainingBalance,
      },
    };
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "BOOKING_CONFLICT"
    ) {
      return {
        success: false,
        error:
          "This time slot has just been reserved. Please select another time.",
      };
    }

    console.error(
      "Booking creation failed:",
      error
    );

    return {
      success: false,
      error:
        "An unexpected error occurred while creating your booking.",
    };
  }
}

// ─── LOOKUP BOOKING ACTION ──────────────────────

export async function lookupBookingAction(
  referenceCode: string,
  email: string
) {
  try {
    const normalizedReference =
      referenceCode.trim().toUpperCase();

    const normalizedEmail =
      email.trim().toLowerCase();

    if (
      !normalizedReference ||
      !normalizedEmail
    ) {
      return {
        success: false,
        error:
          "Please enter your booking reference and email.",
      };
    }

    const result = await db
      .select({
        booking: bookings,

        customer: {
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
          phone: users.phone,
        },

        service: services,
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
          eq(
            bookings.referenceCode,
            normalizedReference
          ),
          eq(
            users.email,
            normalizedEmail
          )
        )
      )
      .limit(1);

    if (result.length === 0) {
      return {
        success: false,
        error:
          "No booking found with that reference code and email. Please check your details.",
      };
    }

    const {
      booking,
      customer,
      service,
    } = result[0];

    // Get assigned engineer details.

    let engineer = null;

    if (booking.engineerId) {
      const [assignedEngineer] = await db
        .select({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          imageUrl: users.imageUrl,
        })
        .from(users)
        .where(
          eq(users.id, booking.engineerId)
        )
        .limit(1);

      engineer =
        assignedEngineer ?? null;
    }

    // Get booking add-ons.

    const attachedAddOns = await db
      .select({
        title: addOns.title,

        price: bookingAddOns.priceAtBooking,
      })
      .from(bookingAddOns)
      .innerJoin(
        addOns,
        eq(
          bookingAddOns.addOnId,
          addOns.id
        )
      )
      .where(
        eq(
          bookingAddOns.bookingId,
          booking.id
        )
      );

    return {
      success: true,

      data: {
        booking,

        customer,

        service,

        engineer,

        addOns: attachedAddOns,
      },
    };
  } catch (error) {
    console.error(
      "Booking lookup failed:",
      error
    );

    return {
      success: false,
      error:
        "An unexpected error occurred.",
    };
  }
}
