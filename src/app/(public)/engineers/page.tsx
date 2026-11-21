import { Suspense } from "react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import EngineersClient from "./engineers-client";
import { Loader2 } from "lucide-react";

// 1. Ek alag component banaya jo DB fetch karega
async function EngineersList() {
  const allEngineers = await db.select().from(users).where(eq(users.role, "staff"));
  return <EngineersClient engineers={allEngineers} />;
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