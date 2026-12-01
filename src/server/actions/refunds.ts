"use server";

import {
  validateSession,
} from "@/lib/auth";

import {
  reconcileBookingRefund,
} from "@/lib/refund-reconciliation";

import {
  revalidatePath,
} from "next/cache";

import { z } from "zod";

export async function reconcileRefundAction(
  bookingId: string
) {
  try {
    const { user } =
      await validateSession();

    if (user?.role !== "admin") {
      return {
        success: false,
        error: "Unauthorized request.",
      };
    }

    if (
      !z.string()
        .uuid()
        .safeParse(bookingId)
        .success
    ) {
      return {
        success: false,
        error: "Invalid booking ID.",
      };
    }

    const result =
      await reconcileBookingRefund(
        bookingId
      );

    if (!result.success) {
      return {
        success: false,
        error: result.message,
        status: result.status,
      };
    }

    revalidatePath("/booking");
    revalidatePath("/my-booking");
    revalidatePath("/admin");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin/reports");
    revalidatePath("/staff");
    revalidatePath("/staff/bookings");

    return {
      success: true,
      status: result.status,
      message: result.message,
    };
  } catch (error) {
    console.error(
      "Refund reconciliation failed:",
      error
    );

    return {
      success: false,
      error:
        "Unable to verify refund status.",
    };
  }
}