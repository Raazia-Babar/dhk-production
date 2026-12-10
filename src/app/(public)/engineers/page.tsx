import { Suspense } from "react";
import { connection } from "next/server";
import { db } from "@/db";
import { users, services, engineerServices } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getNextAvailableSessionsAction } from "@/server/actions/availability";
import EngineersClient from "./engineers-client";
import { Loader2 } from "lucide-react";

// 1. Ek alag component banaya jo DB fetch karega
async function EngineersList() {
   await connection();
  const allEngineers = await db.select({id:users.id,firstName:users.firstName,lastName:users.lastName,imageUrl:users.imageUrl,bio:users.bio,staffCategory:users.staffCategory,specialization:users.specialization,portfolioLinks:users.portfolioLinks}).from(users).where(eq(users.role, "staff"));
  const rates = await db.select({engineerId:engineerServices.engineerId,title:services.title,hourlyRate:engineerServices.hourlyRate}).from(engineerServices).innerJoin(services,eq(services.id,engineerServices.serviceId)).where(and(eq(engineerServices.isActive,true),eq(services.isActive,true)));
  const nextSessions = await getNextAvailableSessionsAction();
  return <EngineersClient engineers={allEngineers.map(e=>({...e,nextAvailable:nextSessions === null ? undefined : nextSessions[e.id] ?? null,rates:rates.filter(r=>r.engineerId===e.id)}))} />;
}

// 2. Main page ab sirf Suspense wrap karega
export default function EngineersPage() {
  return (
    <Suspense 
      fallback={
        <div className="bg-studio-black min-h-screen flex items-center justify-center">
          <Loader2 className="animate-spin text-studio-gold" size={32} />
        </div>
      }
    >
      <EngineersList />
    </Suspense>
  );
}