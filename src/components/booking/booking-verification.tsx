"use client";

import { useState, useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  ShieldCheck,
  Loader2,
  ArrowLeft,
  Mail,
} from "lucide-react";

import {
  requestBookingVerificationAction,
  verifyBookingCodeAction,
} from "@/server/actions/booking-verification";

type Props = {
  referenceCode: string;
  email: string;
  onVerified: () => void | Promise<void>;
  onBack: () => void;
};

export default function BookingVerification({
  referenceCode,
  email,
  onVerified,
  onBack,
}: Props) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(60);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = window.setTimeout(() => {
      setCooldown((value) =>
        Math.max(0, value - 1)
      );
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [cooldown]);

  // ─── VERIFY OTP ─────────────────────────────

  async function handleVerify() {
    if (loading || sending) return;

    if (!/^\d{6}$/.test(code)) {
      setError(
        "Please enter the six-digit code."
      );
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const result =
        await verifyBookingCodeAction({
          referenceCode,
          email,
          code,
        });

      if (!result.success) {
        setError(
          "error" in result
            ? result.error || "Verification failed."
            : "Verification failed."
        );

        return;
      }

      await onVerified();
    } catch {
      setError(
        "Unable to verify booking."
      );
    } finally {
      setLoading(false);
    }
  }

  // ─── RESEND OTP ─────────────────────────────

  async function handleResend() {
    if (cooldown > 0 || sending || loading) {
      return;
    }

    setSending(true);
    setError("");
    setMessage("");

    try {
      const result =
        await requestBookingVerificationAction({
          referenceCode,
          email,
        });

      if (!result.success) {
        setError(
          "error" in result
            ? result.error || "Unable to request code."
            : "Unable to request code."
        );

        return;
      }

      setCooldown(60);
      setCode("");

      setMessage(
        "message" in result
          ? result.message || "Verification code requested."
          : "Verification code requested."
      );
    } catch {
      setError(
        "Unable to request verification code."
      );
    } finally {
      setSending(false);
    }
  }

  // ─── VERIFICATION UI ────────────────────────

  return (
    <div className="space-y-6">

      <div className="text-center">

        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-studio-gold/10 border border-studio-gold/20">

          <ShieldCheck className="w-8 h-8 text-studio-gold" />

        </div>

        <h2 className="text-2xl font-heading font-bold text-white">
          Verify Your Booking
        </h2>

        <p className="text-sm text-muted-foreground mt-3">
          If your booking details are correct,
          a verification code will be sent to:
        </p>

        <p className="text-sm text-studio-gold mt-2 break-all">
          {email}
        </p>

      </div>

      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void handleVerify();
        }}
      >
        <div className="space-y-2">

          <Label htmlFor="booking-otp">
            Verification Code
          </Label>

          <Input
            id="booking-otp"
            value={code}
            onChange={(event) =>
              setCode(
                event.target.value
                  .replace(/\D/g, "")
                  .slice(0, 6)
              )
            }
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            disabled={loading || sending}
            className="h-16 text-center text-2xl tracking-[0.5em] font-mono bg-studio-dark"
          />

          <p className="text-xs text-muted-foreground text-center">
            Your code expires in 10 minutes.
          </p>

        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-sm text-red-400"
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            className="rounded-lg bg-studio-gold/10 border border-studio-gold/20 p-3 text-sm text-studio-gold"
          >
            {message}
          </div>
        )}

        <Button
          type="submit"
          disabled={
            code.length !== 6 ||
            loading ||
            sending
          }
          className="w-full h-12 bg-studio-gold text-black hover:bg-studio-gold/90"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <ShieldCheck className="w-4 h-4 mr-2" />
          )}

          {loading
            ? "Verifying..."
            : "Verify & View Booking"}
        </Button>

      </form>

      <div className="text-center space-y-3">

        <p className="text-sm text-muted-foreground">
          Didn't receive the code?
        </p>

        <Button
          type="button"
          variant="ghost"
          disabled={
            cooldown > 0 ||
            sending ||
            loading
          }
          onClick={handleResend}
          className="text-studio-gold"
        >
          {sending ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Mail className="w-4 h-4 mr-2" />
          )}

          {cooldown > 0
            ? `Resend code in ${cooldown}s`
            : "Resend Verification Code"}
        </Button>

      </div>

      <Button
        type="button"
        variant="ghost"
        onClick={onBack}
        disabled={loading || sending}
        className="w-full text-muted-foreground"
      >
        <ArrowLeft className="w-4 h-4 mr-2" />

        Back to Booking Search

      </Button>

    </div>
  );
}