"use server";

import { db } from "@/db";
import { settings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function getSettingsAction() {
  const rows = await db.select().from(settings);
  // Convert array to key-value object
  const result: Record<string, string> = {};
  rows.forEach(row => { result[row.key] = row.value; });
  return result;
}

export async function updateSettingAction(key: string, value: string) {
  const [existing] = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  
  if (existing) {
    await db.update(settings).set({ value }).where(eq(settings.key, key));
  } else {
    await db.insert(settings).values({ key, value });
  }
  
  revalidatePath("/admin/settings");
  return { success: true };
}