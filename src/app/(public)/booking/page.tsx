
import { connection } from "next/server";
import { Suspense } from "react";
import { db } from "@/db";
import {
  services,
  addOns,
  users,
  engineerServices,
} from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { Loader2 } from "lucide-react";
import { getNextAvailableSessionsAction } from "@/server/actions/availability";
import BookingClient from "./booking-client";

// ─── BOOKING DATA ──────────────────────────────

async function BookingContent() {
   await connection();
  const [
    allServices,
    allAddOns,
    allEngineers,
    allEngineerServices,
    nextSessions,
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
        staffCategory: users.staffCategory,
        specialization: users.specialization,
        portfolioLinks: users.portfolioLinks,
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
      .innerJoin(services, eq(services.id, engineerServices.serviceId))
      .where(and(eq(engineerServices.isActive, true), eq(services.isActive, true))),
    getNextAvailableSessionsAction(),
  ]);

  return (
    <BookingClient
      dbServices={allServices}
      dbAddOns={allAddOns}
      dbEngineers={allEngineers.map(e => ({ ...e, nextAvailable: nextSessions === null ? undefined : nextSessions[e.id] ?? null }))}
      dbEngineerServices={allEngineerServices.filter(m => allEngineers.some(e => e.id === m.engineerId) && m.hourlyRate >= 2000 && m.hourlyRate <= 5000)}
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
