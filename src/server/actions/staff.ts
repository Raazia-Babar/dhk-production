"use server";

import { db } from "@/db";
import { eq, and } from "drizzle-orm";
import { hash } from "@node-rs/argon2";
import { revalidatePath } from "next/cache";
import { users, staffAvailability } from "@/db/schema";

export async function getStaffAction() {
  return await db.select().from(users).where(eq(users.role, "staff"));
}

export async function createStaffAction(formData: FormData) {
  const email = formData.get("email") as string;
  const firstName = formData.get("firstName") as string;
  const lastName = formData.get("lastName") as string;
  const password = formData.get("password") as string;
  const phone = formData.get("phone") as string;
  const imageUrl = formData.get("imageUrl") as string; // 👈 NEW
  const bio = formData.get("bio") as string;           // 👈 NEW

  if (!email || !password) return { success: false, error: "Email & password required." };

  const passwordHash = await hash(password);
  
  try {
    await db.insert(users).values({
      email, firstName, lastName, phone, role: "staff", passwordHash, imageUrl, bio,
    });
    revalidatePath("/admin/staff");
    revalidatePath("/engineers");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: "Email already exists." };
  }
}
export async function deleteStaffAction(id: string) {
  await db.delete(users).where(and(eq(users.id, id), eq(users.role, "staff")));
  revalidatePath("/admin/staff");
  return { success: true };
}

// ... existing imports ...

export async function getStaffWithAvailabilityAction() {
  const allStaff = await db.select().from(users).where(eq(users.role, "staff"));
  
  const staffWithAvail = await Promise.all(
    allStaff.map(async (s) => {
      const avail = await db.select().from(staffAvailability).where(eq(staffAvailability.staffId, s.id));
      return { ...s, availability: avail };
    })
  );
  
  return staffWithAvail;
}