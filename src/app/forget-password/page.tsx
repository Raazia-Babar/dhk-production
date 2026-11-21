"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Loader2, Mail, CheckCircle2 } from "lucide-react";
import { forgotPasswordAction } from "@/server/actions/auth";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [state, formAction, isPending] = useActionState(forgotPasswordAction, null);

  return (
    <div className="bg-studio-black min-h-screen flex items-center justify-center p-4">
      <Card className="bg-studio-dark border-border w-full max-w-md">
        <CardContent className="p-8">
          <div className="text-center mb-8">
            <div className="w-12 h-12 bg-studio-panel rounded-full flex items-center justify-center mx-auto mb-4 border border-border">
              <Mail className="text-studio-gold" size={24} />
            </div>
            <h1 className="font-heading text-2xl font-bold text-white">Reset Password</h1>
            <p className="text-muted-foreground text-sm mt-2">Enter your email and we'll send you a reset link.</p>
          </div>

          {state?.success && (
            <div className="mb-4 bg-green-500/10 border border-green-500/50 text-green-500 p-3 rounded text-sm flex items-center gap-2">
              <CheckCircle2 size={16} /> Check your email for the reset link.
            </div>
          )}

          {state?.error && (
            <div className="mb-4 bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded text-sm flex items-center gap-2">
              <AlertCircle size={16} /> {state.error}
            </div>
          )}

          <form action={formAction} className="space-y-4">
            <div className="space-y-2">
              <Label>Email Address</Label>
              <Input name="email" type="email" required placeholder="admin@dhk.com" className="bg-studio-black border-border" />
            </div>
            <Button type="submit" className="w-full mt-4" disabled={isPending}>
              {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending...</> : "Send Reset Link"}
            </Button>
          </form>

          <div className="mt-6 text-center text-xs text-muted-foreground">
            <Link href="/login" className="hover:text-studio-gold transition-colors">← Back to login</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}