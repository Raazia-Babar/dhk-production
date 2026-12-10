
"use client";

import { useState, useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  X,
  Loader2,
  Save,
  Settings2,
  CheckCircle2,
} from "lucide-react";

import {
  getEngineerServicesAction,
  saveEngineerServiceAction,
} from "@/server/actions/engineer-services";

type Props = {
  engineerId: string;
  engineerName: string;
  onClose: () => void;
};

type ServiceRow = {
  serviceId: string;
  title: string;
  baseRate: number;
  serviceActive: boolean;
  mappingId: string | null;
  hourlyRate: number;
  isActive: boolean;
  rateInput: string;
};

export default function EngineerServicesManager({
  engineerId,
  engineerName,
  onClose,
}: Props) {
  const [rows, setRows] =
    useState<ServiceRow[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState<string | null>(null);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [retry, setRetry] =
    useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const result =
          await getEngineerServicesAction(
            engineerId
          );

        if (cancelled) return;

        if (result.success) {
          setRows(
            result.data.services.map(
              (service) => ({
                ...service,

                rateInput: (
                  service.hourlyRate / 100
                ).toFixed(2),
              })
            )
          );
        } else {
          setError(result.error);
        }
      } catch {
        if (!cancelled) {
          setError(
            "Unable to load engineer services."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [engineerId, retry]);

  function updateRow(
    serviceId: string,
    updates: Partial<ServiceRow>
  ) {
    setSuccess("");

    setRows((previous) =>
      previous.map((row) =>
        row.serviceId === serviceId
          ? { ...row, ...updates }
          : row
      )
    );
  }

  async function handleSave(row: ServiceRow) {
    if (saving) return;

    setError("");
    setSuccess("");

    const rate = Number(row.rateInput);

    if (
      !row.rateInput.trim() ||
      !Number.isFinite(rate) ||
      rate < 20 ||
      rate > 50 ||
      !/^\d+(\.\d{1,2})?$/.test(
        row.rateInput.trim()
      )
    ) {
      setError(
        "Enter an engineer rate of $20–$50 with up to two decimal places."
      );

      return;
    }

    setSaving(row.serviceId);

    try {
      const result =
        await saveEngineerServiceAction({
          engineerId,

          serviceId: row.serviceId,

          hourlyRate: Math.round(
            rate * 100
          ),

          isActive: row.isActive,
        });

      if (!result.success) {
        setError(
          result.error ||
            "Unable to save service."
        );

        return;
      }

      updateRow(row.serviceId, {
        hourlyRate: Math.round(rate * 100),
        rateInput: rate.toFixed(2),
      });

      setSuccess(
        `${row.title} configuration saved.`
      );
    } catch {
      setError(
        "Unable to save service configuration."
      );
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="engineer-services-title"
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-studio-dark shadow-2xl"
      >

        <div className="flex items-start justify-between gap-4 p-6 border-b border-border">

          <div>

            <div className="flex items-center gap-2">

              <Settings2 className="w-5 h-5 text-studio-gold" />

              <h2
                id="engineer-services-title"
                className="font-heading text-xl font-bold text-white"
              >
                Engineer Services
              </h2>

            </div>

            <p className="text-studio-gold text-sm mt-2">
              {engineerName}
            </p>

            <p className="text-sm text-muted-foreground mt-2">
              Assign services and configure
              individual hourly rates.
            </p>

          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={!!saving}
            aria-label="Close engineer services"
            className="text-muted-foreground hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>

        </div>

        <div className="p-6 space-y-4">

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-green-500/20 bg-green-500/10 p-3 text-sm text-green-400"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />

              {success}
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-12">

              <Loader2 className="w-7 h-7 animate-spin text-studio-gold" />

            </div>
          ) : rows.length === 0 ? (
            <div className="text-center py-8 space-y-4">

              <p className="text-muted-foreground text-sm">
                No services loaded.
              </p>

              <Button
                variant="outline"
                onClick={() =>
                  setRetry((value) => value + 1)
                }
              >
                Reload Services
              </Button>

            </div>
          ) : (
            rows.map((row) => (
              <div
                key={row.serviceId}
                className="rounded-xl border border-border bg-studio-black/50 p-4"
              >

                <div className="flex items-start justify-between gap-4 mb-4">

                  <div>

                    <h3 className="font-medium text-white">
                      {row.title}
                    </h3>

                    <p className="text-xs text-muted-foreground mt-1">
                      Standard rate: $
                      {(row.baseRate / 100).toFixed(2)}
                      /hr
                    </p>

                    {!row.serviceActive && (
                      <p className="text-xs text-yellow-400 mt-1">
                        Service globally disabled
                      </p>
                    )}

                  </div>

                  <span
                    className={
                      row.isActive
                        ? "text-xs text-green-400"
                        : "text-xs text-muted-foreground"
                    }
                  >
                    {row.isActive
                      ? "Enabled"
                      : "Disabled"}
                  </span>

                </div>

                <div className="grid sm:grid-cols-2 gap-4 items-end">

                  <div className="space-y-2">

                    <Label
                      htmlFor={`rate-${row.serviceId}`}
                    >
                      Engineer Fee (USD/hour; studio adds $30)
                    </Label>

                    <Input
                      id={`rate-${row.serviceId}`}
                      type="number"
                      min="20"
                      max="50"
                      step="0.01"
                      value={row.rateInput}
                      disabled={!!saving}
                      onChange={(event) =>
                        updateRow(row.serviceId, {
                          rateInput:
                            event.target.value,
                        })
                      }
                      className="bg-studio-black"
                    />

                  </div>

                  <div className="flex items-center justify-between gap-3">

                    <label className="flex items-center gap-2 text-sm text-white">

                      <input
                        type="checkbox"
                        checked={row.isActive}
                        disabled={
                          !!saving ||
                          (
                            !row.serviceActive &&
                            !row.isActive
                          )
                        }
                        onChange={(event) =>
                          updateRow(row.serviceId, {
                            isActive:
                              event.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-yellow-500"
                      />

                      Assign Service

                    </label>

                    <Button
                      size="sm"
                      disabled={!!saving}
                      onClick={() =>
                        handleSave(row)
                      }
                    >

                      {saving === row.serviceId ? (
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      ) : (
                        <Save className="w-4 h-4 mr-2" />
                      )}

                      Save

                    </Button>

                  </div>

                </div>

              </div>
            ))
          )}

        </div>

        <div className="p-6 border-t border-border flex justify-end">

          <Button
            variant="outline"
            onClick={onClose}
            disabled={!!saving}
          >
            Close
          </Button>

        </div>

      </div>

    </div>
  );
}
