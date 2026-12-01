"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

import {
  RefreshCw,
  Loader2,
} from "lucide-react";

import {
  reconcileRefundAction,
} from "@/server/actions/refunds";

type Props = {
  bookingId: string;
  onReconciled: () => void | Promise<void>;
};

export default function RefundReconciliationButton({
  bookingId,
  onReconciled,
}: Props) {
  const [loading, setLoading] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [error, setError] =
    useState("");

  async function handleReconcile() {
    if (loading) return;

    setLoading(true);
    setMessage("");
    setError("");

    try {
      const result =
        await reconcileRefundAction(
          bookingId
        );

      if (!result.success) {
        setError(
          result.error ||
            "Unable to verify refund."
        );

        return;
      }

      setMessage(
        result.message ||
          "Refund verified."
      );

      if (
        result.status === "refunded" ||
        result.status === "already_processed"
      ) {
        await onReconciled();
      }
    } catch {
      setError(
        "Refund verification failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">

      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={loading}
        onClick={handleReconcile}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
        ) : (
          <RefreshCw className="w-4 h-4 mr-2" />
        )}

        {loading
          ? "Verifying Refund..."
          : "Verify Stripe Refund"}
      </Button>

      {message && (
        <p
          role="status"
          className="text-xs text-green-400"
        >
          {message}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="text-xs text-red-400"
        >
          {error}
        </p>
      )}

    </div>
  );
}