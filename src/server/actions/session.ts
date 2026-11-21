"use server";

import { validateSession } from "@/lib/auth";

export async function getCurrentUserAction() {
  const { user } = await validateSession();
  return user;
}