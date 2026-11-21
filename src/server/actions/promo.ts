"use server";

import { db } from "@/db";
import { promoCodes } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function validatePromoAction(code: string) {
  const [promo] = await db.select().from(promoCodes)
    .where(and(eq(promoCodes.code, code.toUpperCase()), eq(promoCodes.isActive, true)))
    .limit(1);
  
  if (!promo) return { success: false, error: "Invalid or expired promo code." };
  return { success: true, discount: promo.discountPercent };
}

export async function getPromosAction() {
  return await db.select().from(promoCodes);
}

export async function createPromoAction(formData: FormData) {
  const code = (formData.get("code") as string).toUpperCase();
  const discountPercent = parseInt(formData.get("discount") as string);
  
  await db.insert(promoCodes).values({ code, discountPercent });
  revalidatePath("/admin/settings");
  return { success: true };
}

export async function deletePromoAction(id: string) {
  await db.delete(promoCodes).where(eq(promoCodes.id, id));
  revalidatePath("/admin/settings");
  return { success: true };
}