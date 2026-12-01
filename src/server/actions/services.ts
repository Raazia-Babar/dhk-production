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

import { services } from "@/db/schema";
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
const schema = z.object({
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().min(1).max(5000),
  price: priceSchema,
  imageUrl: z.string().trim().max(2048).refine(value => {
    if (!value) return true;
    if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) return true;
    try { return new URL(value).protocol === "https:"; } catch { return false; }
  }, "Invalid image URL."),
});
function parse(form: FormData) {
  return schema.parse({ title: form.get("title"), description: form.get("description"), price: form.get("price"), imageUrl: form.get("imageUrl") ?? "" });
}
export async function getServicesAction() {
  await requireAdmin();
  return db.select().from(services);
}
export async function createServiceAction(formData: FormData): Promise<MutationResult> {
  try {
    await requireAdmin();
    const data = parse(formData);
    await db.insert(services).values({ ...data, imageUrl: data.imageUrl || null, features: [] });
    refresh(); return { success: true };
  } catch { return { success: false, error: "Unable to create service. Check the details and price." }; }
}
export async function updateServiceAction(serviceId: string, formData: FormData): Promise<MutationResult> {
  try {
    await requireAdmin();
    const id = z.uuid().parse(serviceId);
    const data = parse(formData);
    const [row] = await db.update(services).set({ ...data, imageUrl: data.imageUrl || null }).where(eq(services.id, id)).returning({ id: services.id });
    if (!row) return { success: false, error: "Service not found." };
    refresh(); return { success: true };
  } catch { return { success: false, error: "Unable to update service." }; }
}
export async function deleteServiceAction(serviceId: string): Promise<MutationResult> {
  try {
    await requireAdmin();
    const id = z.uuid().parse(serviceId);
    const [row] = await db.delete(services).where(eq(services.id, id)).returning({ id: services.id });
    if (!row) return { success: false, error: "Service not found." };
    refresh(); return { success: true };
  } catch { return { success: false, error: "Unable to delete service. Existing bookings or engineer assignments may depend on it." }; }
}
