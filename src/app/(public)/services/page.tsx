import { Suspense } from "react";
import { db } from "@/db";
import { services } from "@/db/schema";
import ServicesClient from "./services-client";
import { Loader2 } from "lucide-react";

async function ServicesList() {
  const allServices = await db.select().from(services);
  return <ServicesClient services={allServices} />;
}

export default function ServicesPage() {
  return (
    <Suspense 
      fallback={
        <div className="bg-studio-black min-h-screen flex items-center justify-center">
          <Loader2 className="animate-spin text-studio-gold" size={32} />
        </div>
      }
    >
      <ServicesList />
    </Suspense>
  );
}