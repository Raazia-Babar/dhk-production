"use server";

import { db } from "@/db";
import { revalidatePath } from "next/cache";
import { validateSession } from "@/lib/auth";
import { z } from "zod";
import { eq } from "drizzle-orm";

async function requireAdmin() {
  const { user } = await validateSession();
  if (!user || user.role !== "admin") throw new Error("Unauthorized access.");
}

type MutationResult = { success: boolean; error?: string };

import { addOns } from "@/db/schema";
const priceSchema = z.string().trim().regex(/^\d{1,7}(\.\d{1,2})?$/)
  .transform(value => Math.round(Number(value) * 100))
  .refine(value => value > 0 && value <= 100000000, "Invalid price.");
function refresh() {
  revalidatePath("/admin/services");
  revalidatePath("/admin/staff");
  revalidatePath("/services");
  revalidatePath("/booking");
  revalidatePath("/");
}
const schema = z.object({ title: z.string().trim().min(1).max(150), price: priceSchema });
export async function getAddOnsAction() {
  await requireAdmin();
  return db.select().from(addOns);
}
export async function createAddOnAction(formData: FormData): Promise<MutationResult> {
  try {
    await requireAdmin();
    const data = schema.parse({ title: formData.get("title"), price: formData.get("price") });
    await db.insert(addOns).values(data);
    refresh(); return { success: true };
  } catch { return { success: false, error: "Unable to create add-on. Check the title and price." }; }
}
export async function deleteAddOnAction(id: string): Promise<MutationResult> {
  try {
    await requireAdmin();
    const [row] = await db.delete(addOns).where(eq(addOns.id, z.uuid().parse(id))).returning({ id: addOns.id });
    if (!row) return { success: false, error: "Add-on not found." };
    refresh(); return { success: true };
  } catch { return { success: false, error: "Unable to delete add-on. Existing bookings may depend on it." }; }
}
