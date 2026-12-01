"use client"; // 🔥 Yeh sab se zaroori hai

import { useState, useEffect, useActionState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { loginAction } from "@/server/actions/auth"; // Check karein yeh path sahi ho
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Loader2, Eye, EyeOff, LockKeyhole } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(loginAction, null);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (state?.success) {
      if (state.role === "admin") router.push("/admin");
      if (state.role === "staff") router.push("/staff");
    }
  }, [state, router]);

  return (
    <div className="bg-studio-black min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-studio-gold/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-studio-gold/5 rounded-full blur-[120px] pointer-events-none" />

      <Card className="bg-studio-dark border-border w-full max-w-md relative z-10 shadow-2xl">
        <CardContent className="p-8">
          <div className="text-center mb-8">
            <div className="w-12 h-12 bg-studio-panel rounded-full flex items-center justify-center mx-auto mb-4 border border-border">
              <LockKeyhole className="text-studio-gold" size={24} />
            </div>
            <h1 className="font-heading text-2xl font-bold text-white">Staff Portal</h1>
            <p className="text-muted-foreground text-sm mt-2">Sign in to manage your studio bookings.</p>
          </div>

          {state?.error && (
            <div className="mb-4 bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded text-sm flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" /> {state.error}
            </div>
          )}

          <form action={formAction} className="space-y-4">
            <div className="space-y-2">
              <Label>Email Address</Label>
              <Input name="email" type="email" placeholder="admin@dhk.com" required className="bg-studio-black border-border" />
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <Label>Password</Label>
                <Link href="/forget-password" className="text-xs text-studio-gold hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input 
                  name="password" 
                  type={showPassword ? "text" : "password"} 
                  required 
                  className="bg-studio-black border-border pr-10" 
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full mt-6" disabled={isPending}>
              {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Signing in...</> : "Sign In"}
            </Button>
          </form>

          <div className="mt-6 text-center text-xs text-muted-foreground">
            <Link href="/" className="hover:text-studio-gold transition-colors">
              ← Back to main website
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}