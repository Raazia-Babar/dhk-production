import { pgTable, text, timestamp, integer, boolean, uuid, jsonb, pgEnum } from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["customer", "staff", "admin"]);
export const bookingStatusEnum = pgEnum("booking_status", ["pending", "confirmed", "cancelled", "completed"]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "paid", "refunded", "failed"]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone"),
  role: roleEnum("role").default("customer").notNull(),
  passwordHash: text("password_hash"),
  imageUrl: text("image_url"), // 👈 NEW
  bio: text("bio"),             // 👈 NEW
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── NEW: SESSIONS TABLE ──────────────────────────────────────────
export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // The session ID is the hashed token
  userId: uuid("user_id").references(() => users.id).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
});

export const services = pgTable("services", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  price: integer("price").notNull(), 
  imageUrl: text("image_url"),
  features: jsonb("features").$type<string[]>().default([]),
  isActive: boolean("is_active").default(true),
});

export const addOns = pgTable("add_ons", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  price: integer("price").notNull(),
  isActive: boolean("is_active").default(true),
});

export const bookings = pgTable("bookings", {
  id: uuid("id").defaultRandom().primaryKey(),
  referenceCode: text("reference_code").notNull().unique(), 
  customerId: uuid("customer_id").references(() => users.id).notNull(),
  serviceId: uuid("service_id").references(() => services.id).notNull(),
  date: timestamp("date").notNull(),
  timeSlot: text("time_slot").notNull(),
  status: bookingStatusEnum("status").default("pending").notNull(),
  totalPrice: integer("total_price").notNull(),
  depositPaid: integer("deposit_paid").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const bookingAddOns = pgTable("booking_add_ons", {
  id: uuid("id").defaultRandom().primaryKey(),
  bookingId: uuid("booking_id").references(() => bookings.id).notNull(),
  addOnId: uuid("add_on_id").references(() => addOns.id).notNull(),
  priceAtBooking: integer("price_at_booking").notNull(),
});

export const payments = pgTable("payments", {
  id: uuid("id").defaultRandom().primaryKey(),
  bookingId: uuid("booking_id").references(() => bookings.id).notNull(),
  stripeSessionId: text("stripe_session_id"),
  amount: integer("amount").notNull(),
  status: paymentStatusEnum("status").default("pending").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const staffAvailability = pgTable("staff_availability", {
  id: uuid("id").defaultRandom().primaryKey(),
  staffId: uuid("staff_id").references(() => users.id).notNull(),
  dayOfWeek: integer("day_of_week").notNull(), // 0 = Sunday, 1 = Monday...
  startTime: text("start_time").notNull(), // "09:00"
  endTime: text("end_time").notNull(), // "17:00"
  isAvailable: boolean("is_available").default(true).notNull(),
});
export const promoCodes = pgTable("promo_codes", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  discountPercent: integer("discount_percent").notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
});