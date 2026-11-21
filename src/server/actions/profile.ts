"use server";

import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { validateSession } from "@/lib/auth";

export async function updateMyProfileAction(formData: FormData) {
  const { user } = await validateSession();
  if (!user) return { success: false, error: "Not authenticated." };

  const bio = formData.get("bio") as string;
  const imageUrl = formData.get("imageUrl") as string;

  await db.update(users).set({ bio, imageUrl }).where(eq(users.id, user.id));

  revalidatePath("/staff/profile");
  revalidatePath("/engineers");
  return { success: true };
}

export async function getMyProfileAction() {
  const { user } = await validateSession();
  if (!user) return null;

  const [profile] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  return profile;
}