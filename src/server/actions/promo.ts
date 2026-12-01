"use server";

import { db } from "@/db";
import { revalidatePath } from "next/cache";
import { validateSession } from "@/lib/auth";
import { z } from "zod";
import { eq, and } from "drizzle-orm";

async function requireAdmin() {
  const { user } = await validateSession();
  if (!user || user.role !== "admin") throw new Error("Unauthorized access.");
}

type MutationResult = { success: boolean; error?: string };
import { promoCodes } from "@/db/schema";
const codeSchema = z.string().trim().min(1).max(100).toUpperCase();
const discountSchema = z.string().trim().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(1).max(100));
export async function validatePromoAction(code: string): Promise<{ success: boolean; discount?: number; error?: string }> {
  try {
    const normalized = codeSchema.parse(code);
    const [promo] = await db.select({ discount: promoCodes.discountPercent }).from(promoCodes).where(and(eq(promoCodes.code, normalized), eq(promoCodes.isActive, true))).limit(1);
    if (!promo || !Number.isInteger(promo.discount) || promo.discount < 1 || promo.discount > 100) return { success: false, error: "Invalid or expired promo code." };
    return { success: true, discount: promo.discount };
  } catch { return { success: false, error: "Unable to validate promo code." }; }
}
export async function getPromosAction() {
  await requireAdmin();
  return db.select().from(promoCodes);
}
export async function createPromoAction(formData: FormData): Promise<MutationResult> {
  try {
    await requireAdmin();
    const code = codeSchema.parse(formData.get("code"));
    const discountPercent = discountSchema.parse(formData.get("discount"));
    const [row] = await db.insert(promoCodes).values({ code, discountPercent }).onConflictDoNothing({ target: promoCodes.code }).returning({ id: promoCodes.id });
    if (!row) return { success: false, error: "Promo code already exists." };
    revalidatePath("/admin/settings"); revalidatePath("/booking");
    return { success: true };
  } catch { return { success: false, error: "Unable to create promo. Enter a code and a discount from 1 to 100%." }; }
}
export async function deletePromoAction(id: string): Promise<MutationResult> {
  try {
    await requireAdmin();
    const [row] = await db.delete(promoCodes).where(eq(promoCodes.id, z.uuid().parse(id))).returning({ id: promoCodes.id });
    if (!row) return { success: false, error: "Promo code not found." };
    revalidatePath("/admin/settings"); revalidatePath("/booking");
    return { success: true };
  } catch { return { success: false, error: "Unable to delete promo code." }; }
}
