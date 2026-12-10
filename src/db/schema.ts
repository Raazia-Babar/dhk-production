
import {
  pgTable,
  text,
  timestamp,
  integer,
  boolean,
  uuid,
  jsonb,
  pgEnum,
  unique,
} from "drizzle-orm/pg-core";

// ─── ENUMS ─────────────────────────────────────────────

export const roleEnum = pgEnum("role", [
  "customer",
  "staff",
  "admin",
]);

export const bookingStatusEnum = pgEnum("booking_status", [
  "pending",
  "confirmed",
  "cancelled",
  "completed",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "paid",
  "refunded",
  "failed",
]);

export const engineerPreferenceEnum = pgEnum(
  "engineer_preference",
  ["specific", "no_preference", "own_engineer"]
);

// ─── USERS ─────────────────────────────────────────────

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone"),

  role: roleEnum("role")
    .default("customer")
    .notNull(),

  passwordHash: text("password_hash"),
  imageUrl: text("image_url"),
  bio: text("bio"),
  staffCategory: text("staff_category"),
  specialization: text("specialization"),
  portfolioLinks: jsonb("portfolio_links").$type<string[]>().default([]),

  createdAt: timestamp("created_at")
    .defaultNow()
    .notNull(),
});

// ─── SESSIONS ──────────────────────────────────────────

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),

  userId: uuid("user_id")
    .references(() => users.id)
    .notNull(),

  expiresAt: timestamp("expires_at", {
    withTimezone: true,
    mode: "date",
  }).notNull(),
});

// ─── SERVICES ──────────────────────────────────────────

export const services = pgTable("services", {
  id: uuid("id").defaultRandom().primaryKey(),

  title: text("title").notNull(),
  description: text("description").notNull(),

  // Price in cents
  price: integer("price").notNull(),

  imageUrl: text("image_url"),

  features: jsonb("features")
    .$type<string[]>()
    .default([]),

  isActive: boolean("is_active").default(true),
});

// ─── ENGINEER SERVICES ─────────────────────────────────

export const engineerServices = pgTable(
  "engineer_services",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    engineerId: uuid("engineer_id")
      .references(() => users.id)
      .notNull(),

    serviceId: uuid("service_id")
      .references(() => services.id)
      .notNull(),

    // Hourly rate in cents
    hourlyRate: integer("hourly_rate").notNull(),

    isActive: boolean("is_active")
      .default(true)
      .notNull(),
  },
  (table) => [
    unique("engineer_service_unique").on(
      table.engineerId,
      table.serviceId
    ),
  ]
);

// ─── ADD-ONS ───────────────────────────────────────────

export const addOns = pgTable("add_ons", {
  id: uuid("id").defaultRandom().primaryKey(),

  title: text("title").notNull(),
  price: integer("price").notNull(),

  isActive: boolean("is_active").default(true),
});

// ─── BOOKINGS ──────────────────────────────────────────

export const bookings = pgTable("bookings", {
  id: uuid("id").defaultRandom().primaryKey(),

  referenceCode: text("reference_code")
    .notNull()
    .unique(),

  // Customer
  customerId: uuid("customer_id")
    .references(() => users.id)
    .notNull(),

  // Selected service
  serviceId: uuid("service_id")
    .references(() => services.id)
    .notNull(),

  // Engineer selection
  engineerId: uuid("engineer_id")
    .references(() => users.id),

  engineerPreference: engineerPreferenceEnum(
    "engineer_preference"
  ),

  // Session date and time
  date: timestamp("date").notNull(),

  timeSlot: text("time_slot").notNull(),

  // Session duration
  durationMinutes: integer("duration_minutes"),

  // Hourly rate at the time of booking
  hourlyRate: integer("hourly_rate"),
  studioShare: integer("studio_share"),
  engineerShare: integer("engineer_share"),
  addOnShare: integer("add_on_share"),
  pricingEngineerId: uuid("pricing_engineer_id"),

  // Additional customer information
  guestCount: integer("guest_count").default(1),

  ownEngineerName: text("own_engineer_name"),

  notes: text("notes"),

  // Booking status
  status: bookingStatusEnum("status")
    .default("pending")
    .notNull(),

  // Pricing and deposit
  totalPrice: integer("total_price").notNull(),

  depositPaid: integer("deposit_paid")
    .default(0)
    .notNull(),

  createdAt: timestamp("created_at")
    .defaultNow()
    .notNull(),
});

// ─── BOOKING ADD-ONS ───────────────────────────────────

export const bookingAddOns = pgTable("booking_add_ons", {
  id: uuid("id").defaultRandom().primaryKey(),

  bookingId: uuid("booking_id")
    .references(() => bookings.id)
    .notNull(),

  addOnId: uuid("add_on_id")
    .references(() => addOns.id)
    .notNull(),

  priceAtBooking: integer("price_at_booking").notNull(),
}, (table) => [
  unique("booking_add_on_unique").on(table.bookingId, table.addOnId),
]);

// ─── PAYMENTS ──────────────────────────────────────────

export const payments = pgTable("payments", {
  id: uuid("id").defaultRandom().primaryKey(),

  bookingId: uuid("booking_id")
    .references(() => bookings.id)
    .notNull(),

  stripeSessionId: text("stripe_session_id").unique(),

  amount: integer("amount").notNull(),

  status: paymentStatusEnum("status")
    .default("pending")
    .notNull(),

  createdAt: timestamp("created_at")
    .defaultNow()
    .notNull(),
});

// ─── SETTINGS ──────────────────────────────────────────

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),

  value: text("value").notNull(),
});

// ─── STAFF AVAILABILITY ────────────────────────────────

export const staffAvailability = pgTable(
  "staff_availability",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    staffId: uuid("staff_id")
      .references(() => users.id)
      .notNull(),

    // 0 = Sunday, 1 = Monday, etc.
    dayOfWeek: integer("day_of_week").notNull(),

    // Example: "09:00"
    startTime: text("start_time").notNull(),

    // Example: "17:00"
    endTime: text("end_time").notNull(),

    isAvailable: boolean("is_available")
      .default(true)
      .notNull(),
  },
  (table) => [
    unique("staff_availability_day_unique").on(table.staffId, table.dayOfWeek),
  ]
);

// ─── PROMO CODES ───────────────────────────────────────

export const promoCodes = pgTable("promo_codes", {
  id: uuid("id").defaultRandom().primaryKey(),

  code: text("code").notNull().unique(),

  discountPercent: integer("discount_percent").notNull(),

  isActive: boolean("is_active").default(true),

  createdAt: timestamp("created_at")
    .defaultNow()
    .notNull(),
});

// ─── PASSWORD RESET TOKENS ─────────────────────────────

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    userId: uuid("user_id")
      .references(() => users.id)
      .notNull(),

    token: text("token").notNull().unique(),

    expiresAt: timestamp("expires_at").notNull(),
  }
);
// ─── GUEST BOOKING VERIFICATION ─────────────

export const bookingVerificationCodes = pgTable(
  "booking_verification_codes",
  {
    bookingId: uuid("booking_id")
      .primaryKey()
      .references(() => bookings.id, {
        onDelete: "cascade",
      }),

    codeHash: text("code_hash").notNull(),

    attempts: integer("attempts")
      .default(0)
      .notNull(),

    requestCount: integer("request_count")
      .default(1)
      .notNull(),

    windowStartedAt: timestamp("window_started_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    expiresAt: timestamp("expires_at", {
      withTimezone: true,
    }).notNull(),

    lastSentAt: timestamp("last_sent_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    verifiedAt: timestamp("verified_at", {
      withTimezone: true,
    }),
  }
);

// ─── GUEST BOOKING ACCESS SESSIONS ──────────

export const bookingAccessSessions = pgTable(
  "booking_access_sessions",
  {
    id: uuid("id")
      .defaultRandom()
      .primaryKey(),

    bookingId: uuid("booking_id")
      .references(() => bookings.id, {
        onDelete: "cascade",
      })
      .notNull(),

    tokenHash: text("token_hash")
      .notNull()
      .unique(),

    expiresAt: timestamp("expires_at", {
      withTimezone: true,
    }).notNull(),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  }
);

export const requestRateLimits = pgTable("request_rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const engineerReviews = pgTable("engineer_reviews", {
  bookingId: uuid("booking_id").primaryKey().references(() => bookings.id),
  engineerId: uuid("engineer_id").notNull().references(() => users.id),
  rating: integer("rating").notNull(),
  comment: text("comment").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const staffTimeOff = pgTable("staff_time_off", {
  id: uuid("id").defaultRandom().primaryKey(),
  staffId: uuid("staff_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  day: text("day").notNull(),
}, (t) => [unique("staff_time_off_day_unique").on(t.staffId, t.day)]);
