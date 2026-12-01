"use client";

import { useActionState, useState, Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Loader2, KeyRound, Eye, EyeOff } from "lucide-react";
import { resetPasswordAction } from "@/server/actions/auth";
import { useSearchParams } from "next/navigation";

// 1. Inner Component jo searchParams use karega
function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  
  const [state, formAction, isPending] = useActionState(resetPasswordAction, null);
  const [showPassword, setShowPassword] = useState(false);

  if (!token) return <div className="text-white text-center py-20">Invalid token.</div>;

  return (
    <div className="bg-studio-black min-h-screen flex items-center justify-center p-4">
      <Card className="bg-studio-dark border-border w-full max-w-md">
        <CardContent className="p-8">
          <div className="text-center mb-8">
            <div className="w-12 h-12 bg-studio-panel rounded-full flex items-center justify-center mx-auto mb-4 border border-border">
              <KeyRound className="text-studio-gold" size={24} />
            </div>
            <h1 className="font-heading text-2xl font-bold text-white">Set New Password</h1>
            <p className="text-muted-foreground text-sm mt-2">Please enter your new password below.</p>
          </div>

          {state?.error && (
            <div className="mb-4 bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded text-sm flex items-center gap-2">
              <AlertCircle size={16} /> {state.error}
            </div>
          )}

          {state?.success && <p role="status" className="text-green-400 mb-4">Password updated. <a href="/login" className="underline">Sign in</a></p>}
          <form action={formAction} className="space-y-4">
            <input type="hidden" name="token" value={token} />
            
            <div className="space-y-2">
              <Label>New Password</Label>
              <div className="relative">
                <Input 
                  name="password" 
                  type={showPassword ? "text" : "password"} 
                  required 
                  minLength={8} 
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
              {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating...</> : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

// 2. Main Page jo Suspense se wrap karega
export default function ResetPasswordPage() {
  return (
    <Suspense fallback={
      <div className="bg-studio-black min-h-screen flex items-center justify-center p-4">
        <Loader2 className="h-8 w-8 animate-spin text-studio-gold" />
      </div>
    }>
      <ResetPasswordForm />
    </Suspense>
  );
}