"use server";

import { db } from "@/db";

import {
  users,
  staffAvailability,
} from "@/db/schema";

import { eq, and } from "drizzle-orm";

import { hash } from "@node-rs/argon2";

import { revalidatePath } from "next/cache";

import { validateSession } from "@/lib/auth";

import { z } from "zod";

// ─── ADMIN AUTHORIZATION ────────────────────

async function requireAdmin() {
  const { user } = await validateSession();

  if (!user || user.role !== "admin") {
    throw new Error("Unauthorized access.");
  }

  return user;
}

// ─── SAFE STAFF FIELDS ──────────────────────

const staffFields = {
  id: users.id,
  email: users.email,
  firstName: users.firstName,
  lastName: users.lastName,
  phone: users.phone,
  role: users.role,
  imageUrl: users.imageUrl,
  bio: users.bio,
  createdAt: users.createdAt,
};

// ─── VALIDATION ─────────────────────────────

const createStaffSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .max(254)
    .toLowerCase(),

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

  password: z
    .string()
    .min(8, "Password must contain at least 8 characters.")
    .max(128),

  phone: z
    .string()
    .trim()
    .max(30),

  imageUrl: z
    .string()
    .trim()
    .max(2048)
    .refine((value) => {
      if (!value) return true;

      if (
        value.startsWith("/") &&
        !value.startsWith("//") &&
        !value.includes("\\")
      ) {
        return true;
      }

      try {
        const url = new URL(value);

        return (
          url.protocol === "https:" ||
          url.protocol === "http:"
        );
      } catch {
        return false;
      }
    }, "Enter a valid image URL."),

  bio: z
    .string()
    .trim()
    .max(3000),
});

// ─── REVALIDATE STAFF PAGES ──────────────────

function revalidateStaffPages() {
  revalidatePath("/admin");
  revalidatePath("/admin/staff");
  revalidatePath("/admin/staff/availability");
  revalidatePath("/admin/bookings");
  revalidatePath("/engineers");
  revalidatePath("/booking");
}

// ─── GET STAFF MEMBERS ──────────────────────

export async function getStaffAction() {
  await requireAdmin();

  return await db
    .select(staffFields)
    .from(users)
    .where(eq(users.role, "staff"))
    .orderBy(users.firstName, users.lastName);
}

// ─── CREATE STAFF MEMBER ────────────────────

export async function createStaffAction(
  formData: FormData
): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await requireAdmin();

    const parsed = createStaffSchema.safeParse({
      email: formData.get("email"),
      firstName: formData.get("firstName"),
      lastName: formData.get("lastName"),
      password: formData.get("password"),
      phone: formData.get("phone") ?? "",
      imageUrl: formData.get("imageUrl") ?? "",
      bio: formData.get("bio") ?? "",
    });

    if (!parsed.success) {
      return {
        success: false,
        error:
          parsed.error.issues[0]?.message ||
          "Invalid staff details.",
      };
    }

    const {
      email,
      firstName,
      lastName,
      password,
      phone,
      imageUrl,
      bio,
    } = parsed.data;

    const [existingUser] = await db
      .select({
        id: users.id,
      })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existingUser) {
      return {
        success: false,
        error: "Email already exists.",
      };
    }

    const passwordHash = await hash(password);

    const [createdStaff] = await db
      .insert(users)
      .values({
        email,
        firstName,
        lastName,
        phone: phone || null,
        role: "staff",
        passwordHash,
        imageUrl: imageUrl || null,
        bio: bio || null,
      })
      .onConflictDoNothing({
        target: users.email,
      })
      .returning({
        id: users.id,
      });

    if (!createdStaff) {
      return {
        success: false,
        error: "Email already exists.",
      };
    }

    revalidateStaffPages();

    return {
      success: true,
    };
  } catch {
    console.error("Staff creation failed.");

    return {
      success: false,
      error: "Unable to create staff member.",
    };
  }
}

// ─── DELETE STAFF MEMBER ────────────────────

export async function deleteStaffAction(
  id: string
): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await requireAdmin();

    const parsed = z.uuid().safeParse(id);

    if (!parsed.success) {
      return {
        success: false,
        error: "Invalid staff ID.",
      };
    }

    const [deletedStaff] = await db
      .delete(users)
      .where(
        and(
          eq(users.id, parsed.data),
          eq(users.role, "staff")
        )
      )
      .returning({
        id: users.id,
      });

    if (!deletedStaff) {
      return {
        success: false,
        error: "Staff member not found.",
      };
    }

    revalidateStaffPages();

    return {
      success: true,
    };
  } catch {
    console.error("Staff deletion failed.");

    return {
      success: false,
      error:
        "Unable to remove staff member. Existing bookings, sessions or service assignments may depend on this account.",
    };
  }
}

// ─── STAFF WITH AVAILABILITY ────────────────

export async function getStaffWithAvailabilityAction() {
  await requireAdmin();

  const allStaff = await db
    .select(staffFields)
    .from(users)
    .where(eq(users.role, "staff"))
    .orderBy(users.firstName, users.lastName);

  const availability = await db
    .select()
    .from(staffAvailability)
    .orderBy(staffAvailability.dayOfWeek);

  return allStaff.map((staff) => ({
    ...staff,

    availability: availability.filter(
      (item) => item.staffId === staff.id
    ),
  }));
}