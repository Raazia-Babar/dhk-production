"use server";

import { db } from "@/db";

import {
  users,
  services,
  engineerServices,
} from "@/db/schema";

import { eq, and, asc } from "drizzle-orm";
import { validateSession } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";

async function isAdmin() {
  const { user } = await validateSession();

  return user?.role === "admin";
}

const mappingSchema = z.object({
  engineerId: z.string().uuid(),
  serviceId: z.string().uuid(),

  hourlyRate: z.number()
    .int()
    .min(1)
    .max(100000000),

  isActive: z.boolean(),
});

// ─── GET ENGINEER CONFIGURATION ───────────────

export async function getEngineerServicesAction(
  engineerId: string
) {
  try {
    if (!(await isAdmin())) {
      return {
        success: false as const,
        error: "Unauthorized request.",
      };
    }

    if (
      !z.string().uuid().safeParse(engineerId).success
    ) {
      return {
        success: false as const,
        error: "Invalid engineer ID.",
      };
    }

    const [engineer] = await db
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(users)
      .where(
        and(
          eq(users.id, engineerId),
          eq(users.role, "staff")
        )
      )
      .limit(1);

    if (!engineer) {
      return {
        success: false as const,
        error: "Engineer not found.",
      };
    }

    const allServices = await db
      .select({
        id: services.id,
        title: services.title,
        price: services.price,
        isActive: services.isActive,
      })
      .from(services)
      .orderBy(asc(services.title));

    const mappings = await db
      .select()
      .from(engineerServices)
      .where(
        eq(
          engineerServices.engineerId,
          engineerId
        )
      );

    return {
      success: true as const,

      data: {
        engineer,

        services: allServices.map((service) => {
          const mapping = mappings.find(
            (item) =>
              item.serviceId === service.id
          );

          return {
            serviceId: service.id,

            title: service.title,

            baseRate: service.price,

            serviceActive:
              service.isActive === true,

            mappingId: mapping?.id ?? null,

            hourlyRate:
              mapping?.hourlyRate ??
              service.price,

            isActive:
              mapping?.isActive === true,
          };
        }),
      },
    };
  } catch (error) {
    console.error(
      "Get engineer services failed:",
      error
    );

    return {
      success: false as const,
      error: "Unable to load engineer services.",
    };
  }
}

// ─── SAVE ENGINEER SERVICE ────────────────────

export async function saveEngineerServiceAction(
  input: unknown
) {
  try {
    if (!(await isAdmin())) {
      return {
        success: false,
        error: "Unauthorized request.",
      };
    }

    const parsed = mappingSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        error:
          parsed.error.issues[0]?.message ||
          "Invalid service configuration.",
      };
    }

    const {
      engineerId,
      serviceId,
      hourlyRate,
      isActive,
    } = parsed.data;

    const [engineer] = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.id, engineerId),
          eq(users.role, "staff")
        )
      )
      .limit(1);

    if (!engineer) {
      return {
        success: false,
        error: "Engineer not found.",
      };
    }

    const [service] = await db
      .select()
      .from(services)
      .where(eq(services.id, serviceId))
      .limit(1);

    if (!service) {
      return {
        success: false,
        error: "Service not found.",
      };
    }

    if (
      isActive &&
      service.isActive !== true
    ) {
      return {
        success: false,
        error:
          "Activate this service before assigning it.",
      };
    }

    await db
      .insert(engineerServices)
      .values({
        engineerId,
        serviceId,
        hourlyRate,
        isActive,
      })
      .onConflictDoUpdate({
        target: [
          engineerServices.engineerId,
          engineerServices.serviceId,
        ],

        set: {
          hourlyRate,
          isActive,
        },
      });

    revalidatePath("/admin/staff");
    revalidatePath("/admin/services");
    revalidatePath("/booking");

    return {
      success: true,
      message: "Engineer service saved.",
    };
  } catch (error) {
    console.error(
      "Save engineer service failed:",
      error
    );

    return {
      success: false,
      error: "Unable to save engineer service.",
    };
  }
}