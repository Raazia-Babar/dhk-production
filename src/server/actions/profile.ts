"use server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { validateSession } from "@/lib/auth";
import { z } from "zod";
const schema = z.object({bio: z.string().trim().max(3000), imageUrl: z.string().trim().max(2048).refine(v => !v || (/^\/(?!\/)/.test(v) && !v.includes("\\")) || /^https:\/\//i.test(v), "Use an HTTPS image URL or local path.")});
export async function updateMyProfileAction(formData: FormData) {
  const {user} = await validateSession();
  if (!user || user.role !== "staff") return {success:false,error:"Unauthorized."};
  const parsed = schema.safeParse({bio:formData.get("bio") ?? "",imageUrl:formData.get("imageUrl") ?? ""});
  if (!parsed.success) return {success:false,error:parsed.error.issues[0]?.message ?? "Invalid profile."};
  await db.update(users).set({bio:parsed.data.bio || null,imageUrl:parsed.data.imageUrl || null}).where(and(eq(users.id,user.id),eq(users.role,"staff")));
  for (const path of ["/staff/profile","/engineers","/booking"]) revalidatePath(path);
  return {success:true};
}
export async function getMyProfileAction() {
  const {user} = await validateSession();
  return user?.role === "staff" ? user : null;
}
