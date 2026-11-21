import { Suspense } from "react";
import { validateSession } from "@/lib/auth";
import { redirect } from "next/navigation";

// Auth check ko alag component mein wrap kiya taake Suspense kaam kare
async function AdminAuthGate({ children }: { children: React.ReactNode }) {
  const { user } = await validateSession();
  
  if (!user || user.role !== "admin") {
    redirect("/login");
  }
  
  return <>{children}</>;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-studio-black flex items-center justify-center text-white">
        Checking permissions...
      </div>
    }>
      <AdminAuthGate>{children}</AdminAuthGate>
    </Suspense>
  );
}