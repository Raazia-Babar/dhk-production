"use server";

import { db } from "@/db";
import { addOns } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function getAddOnsAction() {
  return await db.select().from(addOns);
}

export async function createAddOnAction(formData: FormData) {
  const title = formData.get("title") as string;
  const price = parseInt(formData.get("price") as string) * 100;

  await db.insert(addOns).values({ title, price });
  revalidatePath("/admin/services");
  return { success: true };
}

export async function deleteAddOnAction(id: string) {
  await db.delete(addOns).where(eq(addOns.id, id));
  revalidatePath("/admin/services");
  return { success: true };
}