
import { z } from "zod";

// ─── ENGINEER PREFERENCE ───────────────────────

export const engineerPreferenceSchema = z.enum([
  "specific",
  "no_preference",
  "own_engineer",
]);

// ─── ALLOWED SESSION DURATIONS ─────────────────

export const BOOKING_DURATIONS = [
  120,
  180,
  240,
  300,
  360,
  480,
] as const;

// ─── DATE VALIDATION ───────────────────────────

const bookingDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, {
    message: "Invalid booking date.",
  })
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);

    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, {
    message: "Please select a valid date.",
  });

// ─── DURATION VALIDATION ───────────────────────

const durationSchema = z
  .number()
  .int()
  .refine(
    (value) =>
      BOOKING_DURATIONS.some(
        (duration) => duration === value
      ),
    {
      message: "Invalid session duration.",
    }
  );

// ─── BOOKING SELECTION ─────────────────────────

const bookingSelectionSchema = z.object({
  serviceId: z.string().uuid(),

  engineerPreference: engineerPreferenceSchema,

  engineerId: z.string().uuid().nullable().optional(),

  durationMinutes: durationSchema,

  date: bookingDateSchema,
});

// ─── ENGINEER VALIDATION ───────────────────────

function validateEngineerSelection(
  data: {
    engineerPreference: z.infer<
      typeof engineerPreferenceSchema
    >;
    engineerId?: string | null;
  },
  ctx: z.RefinementCtx
) {
  if (
    data.engineerPreference === "specific" &&
    !data.engineerId
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["engineerId"],
      message: "Please select an engineer.",
    });
  }

  if (
    data.engineerPreference !== "specific" &&
    data.engineerId
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["engineerId"],
      message: "Invalid engineer selection.",
    });
  }
}

// ─── AVAILABILITY REQUEST ──────────────────────

export const bookingAvailabilitySchema =
  bookingSelectionSchema.superRefine(
    validateEngineerSelection
  );

// ─── CREATE BOOKING VALIDATION ─────────────────

export const createBookingSchema =
  bookingSelectionSchema
    .extend({
      expectedTotalPrice: z.number().int().min(0).max(2147483647),
      expectedHourlyRate: z.number().int().min(1).max(2147483647),
      // Session time

      timeSlot: z
        .string()
        .trim()
        .regex(
          /^(0?[1-9]|1[0-2]):[0-5]\d (AM|PM)$/,
          {
            message: "Invalid session time.",
          }
        ),

      // Customer information

      firstName: z
        .string()
        .trim()
        .min(2, "First name is required.")
        .max(100),

      lastName: z
        .string()
        .trim()
        .min(2, "Last name is required.")
        .max(100),

      email: z
        .string()
        .trim()
        .email("Please enter a valid email.")
        .max(254)
        .toLowerCase(),

      phone: z
        .string()
        .trim()
        .max(30)
        .optional(),

      // Number of guests

      guestCount: z
        .number()
        .int()
        .min(1, "At least one guest is required.")
        .max(100)
        .default(1),

      // External engineer

      ownEngineerName: z
        .string()
        .trim()
        .max(150)
        .optional(),

      // Additional instructions

      notes: z
        .string()
        .trim()
        .max(2000)
        .optional(),

      // Optional add-ons

      addOnIds: z
        .array(z.string().uuid())
        .max(50)
        .default([])
        .transform((ids) => [...new Set(ids)]),

      // Promo code

      promoCode: z
        .string()
        .trim()
        .max(100)
        .toUpperCase()
        .optional(),
    })
    .superRefine((data, ctx) => {
      validateEngineerSelection(data, ctx);

      if (
        data.engineerPreference === "own_engineer" &&
        !data.ownEngineerName?.trim()
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["ownEngineerName"],
          message: "Please enter your engineer's name.",
        });
      }
    });

// ─── TYPES ─────────────────────────────────────

export type CreateBookingInput = z.input<
  typeof createBookingSchema
>;

export type CreateBookingData = z.output<
  typeof createBookingSchema
>;

export type BookingAvailabilityInput = z.input<
  typeof bookingAvailabilitySchema
>;
