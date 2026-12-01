"use server";

import { db } from "@/db";
import { settings } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { validateSession } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";

// ─── SETTINGS TYPES ─────────────────────────

type StudioSettings = {
  studio_name: string;
  studio_email: string;
  studio_phone: string;
  opening_hour: string;
  closing_hour: string;
  slot_duration: string;
  deposit_percent: string;
  cancel_policy_hours: string;
};

// ─── VALIDATION ─────────────────────────────

const schema = z.object({
  studio_name: z
    .string()
    .trim()
    .min(1)
    .max(150),

  studio_email: z
    .string()
    .trim()
    .email()
    .max(254),

  studio_phone: z
    .string()
    .trim()
    .max(30),
}).strict();

const keys = [
  "studio_name",
  "studio_email",
  "studio_phone",
];

// ─── ADMIN AUTHORIZATION ────────────────────

async function requireAdmin() {
  const { user } = await validateSession();

  if (!user || user.role !== "admin") {
    throw new Error("Unauthorized access.");
  }
}

// ─── GET SETTINGS ───────────────────────────

export async function getSettingsAction():
  Promise<StudioSettings> {

  await requireAdmin();

  const rows = await db
    .select()
    .from(settings)
    .where(inArray(settings.key, keys));

  const storedSettings: Record<string, string> =
    Object.fromEntries(
      rows.map((row) => [
        row.key,
        row.value,
      ])
    );

  return {
    studio_name:
      storedSettings.studio_name ??
      "DHK Productions",

    studio_email:
      storedSettings.studio_email ?? "",

    studio_phone:
      storedSettings.studio_phone ?? "",

    opening_hour:
      process.env.STUDIO_OPEN_TIME || "09:00",

    closing_hour:
      process.env.STUDIO_CLOSE_TIME || "21:00",

    slot_duration: "60",

    deposit_percent: "50",

    cancel_policy_hours: "48",
  };
}

// ─── UPDATE SETTINGS ────────────────────────

export async function updateSettingsAction(
  input: unknown
): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await requireAdmin();

    const parsed = schema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        error:
          parsed.error.issues[0]?.message ||
          "Invalid settings.",
      };
    }

    await db.transaction(async (tx) => {
      for (const [key, value] of Object.entries(
        parsed.data
      )) {
        await tx
          .insert(settings)
          .values({
            key,
            value,
          })
          .onConflictDoUpdate({
            target: settings.key,
            set: {
              value,
            },
          });
      }
    });

    revalidatePath("/admin/settings");

    return {
      success: true,
    };
  } catch {
    return {
      success: false,
      error: "Unable to save settings.",
    };
  }
}