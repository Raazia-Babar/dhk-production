import { Suspense } from "react";
import { validateSession } from "@/lib/auth";
import { redirect } from "next/navigation";

async function StaffAuthGate({ children }: { children: React.ReactNode }) {
  const { user } = await validateSession();
  
  if (!user || (user.role !== "staff" && user.role !== "admin")) {
    redirect("/login");
  }
  
  return <>{children}</>;
}

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-studio-black flex items-center justify-center text-white">
        Checking permissions...
      </div>
    }>
      <StaffAuthGate>{children}</StaffAuthGate>
    </Suspense>
  );
}