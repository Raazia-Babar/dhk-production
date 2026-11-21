"use server";

import { db } from "@/db";
import { services } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function getServicesAction() {
  return await db.select().from(services);
}

export async function createServiceAction(formData: FormData) {
  const title = formData.get("title") as string;
  const description = formData.get("description") as string;
  const price = parseInt(formData.get("price") as string) * 100; // dollars to cents
  const imageUrl = formData.get("imageUrl") as string;

  if (!title || !description || !price) {
    return { success: false, error: "All fields required." };
  }

  await db.insert(services).values({
    title,
    description,
    price,
    imageUrl: imageUrl || null,
    features: [],
  });

  revalidatePath("/admin/services");
  revalidatePath("/services");
  return { success: true };
}

export async function updateServiceAction(serviceId: string, formData: FormData) {
  const title = formData.get("title") as string;
  const description = formData.get("description") as string;
  const price = parseInt(formData.get("price") as string) * 100;
  const imageUrl = formData.get("imageUrl") as string;

  await db.update(services).set({
    title, description, price, imageUrl: imageUrl || null,
  }).where(eq(services.id, serviceId));

  revalidatePath("/admin/services");
  revalidatePath("/services");
  return { success: true };
}

export async function deleteServiceAction(serviceId: string) {
  await db.delete(services).where(eq(services.id, serviceId));
  revalidatePath("/admin/services");
  revalidatePath("/services");
  return { success: true };
}