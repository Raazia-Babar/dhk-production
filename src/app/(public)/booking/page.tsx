
import { Suspense } from "react";
import { db } from "@/db";
import {
  services,
  addOns,
  users,
  engineerServices,
} from "@/db/schema";
import { eq } from "drizzle-orm";
import { Loader2 } from "lucide-react";
import BookingClient from "./booking-client";

// ─── BOOKING DATA ──────────────────────────────

async function BookingContent() {
  const [
    allServices,
    allAddOns,
    allEngineers,
    allEngineerServices,
  ] = await Promise.all([
    db
      .select()
      .from(services)
      .where(eq(services.isActive, true)),

    db
      .select()
      .from(addOns)
      .where(eq(addOns.isActive, true)),

    db
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        imageUrl: users.imageUrl,
        bio: users.bio,
      })
      .from(users)
      .where(eq(users.role, "staff")),

    db
      .select({
        id: engineerServices.id,
        engineerId: engineerServices.engineerId,
        serviceId: engineerServices.serviceId,
        hourlyRate: engineerServices.hourlyRate,
      })
      .from(engineerServices)
      .where(eq(engineerServices.isActive, true)),
  ]);

  return (
    <BookingClient
      dbServices={allServices}
      dbAddOns={allAddOns}
      dbEngineers={allEngineers}
      dbEngineerServices={allEngineerServices}
    />
  );
}

// ─── LOADING STATE ─────────────────────────────

function BookingLoading() {
  return (
    <div className="min-h-screen bg-studio-black flex flex-col items-center justify-center gap-4">
      <Loader2
        size={32}
        className="animate-spin text-studio-gold"
      />

      <p className="text-sm text-muted-foreground">
        Loading booking options...
      </p>
    </div>
  );
}

// ─── BOOKING PAGE ──────────────────────────────

export default function BookingPage() {
  return (
    <Suspense fallback={<BookingLoading />}>
      <BookingContent />
    </Suspense>
  );
}
