
"use client";

import type { ReactNode } from "react";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import {
  CalendarDays,
  Clock,
  User,
  Users,
  Music,
  Receipt,
} from "lucide-react";

import { cn } from "@/lib/utils";

type BookingDetails = {
  id: string;
  referenceCode: string;
  date: Date | string;
  timeSlot: string;
  durationMinutes: number | null;
  engineerPreference: string | null;
  guestCount: number | null;
  notes?: string | null;
  status: string;

  ownEngineerName?: string | null;
  hourlyRate?: number | null;
  totalPrice?: number;
  depositPaid?: number;
};

type Person = {
  firstName: string;
  lastName: string;
  email?: string;
};

type Props = {
  booking: BookingDetails;

  customer: Person;

  service: {
    title: string;
  };

  engineer?: Person | null;

  showPayment?: boolean;

  actions?: ReactNode;
};

function formatMoney(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount / 100);
}

function statusClass(status: string) {
  switch (status) {
    case "confirmed":
      return "bg-green-500/10 text-green-400 border-green-500/20";

    case "pending":
      return "bg-yellow-500/10 text-yellow-400 border-yellow-500/20";

    case "completed":
      return "bg-blue-500/10 text-blue-400 border-blue-500/20";

    case "cancelled":
      return "bg-red-500/10 text-red-400 border-red-500/20";

    default:
      return "bg-white/5 text-white border-border";
  }
}

export default function BookingDetailsCard({
  booking,
  customer,
  service,
  engineer,
  showPayment = false,
  actions,
}: Props) {
  const date = new Date(
    booking.date
  ).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

  const engineerName =
    booking.engineerPreference === "own_engineer"
      ? booking.ownEngineerName ||
        "Customer's own engineer"
      : engineer
      ? `${engineer.firstName} ${engineer.lastName}`
      : "Not assigned";

  return (
    <Card className="bg-studio-dark border-border">

      <CardContent className="p-5 space-y-5">

        <div className="flex justify-between items-start gap-3">

          <div>

            <p className="text-xs font-mono text-studio-gold mb-2">
              {booking.referenceCode}
            </p>

            <h3 className="text-lg font-heading font-semibold text-white">
              {service.title}
            </h3>

          </div>

          <span
            className={cn(
              "px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-wide",
              statusClass(booking.status)
            )}
          >
            {booking.status}
          </span>

        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">

          <div className="space-y-1">

            <p className="flex items-center gap-2 text-muted-foreground text-xs">

              <CalendarDays className="w-4 h-4 text-studio-gold" />

              Date

            </p>

            <p className="text-white">
              {date}
            </p>

          </div>

          <div className="space-y-1">

            <p className="flex items-center gap-2 text-muted-foreground text-xs">

              <Clock className="w-4 h-4 text-studio-gold" />

              Session Time

            </p>

            <p className="text-white">
              {booking.timeSlot}
            </p>

          </div>

          <div className="space-y-1">

            <p className="flex items-center gap-2 text-muted-foreground text-xs">

              <Clock className="w-4 h-4 text-studio-gold" />

              Duration

            </p>

            <p className="text-white">

              {booking.durationMinutes !== null
                ? `${booking.durationMinutes / 60} hours`
                : "Not specified"}

            </p>

          </div>

          <div className="space-y-1">

            <p className="flex items-center gap-2 text-muted-foreground text-xs">

              <Users className="w-4 h-4 text-studio-gold" />

              Guests

            </p>

            <p className="text-white">
              {booking.guestCount ?? 1}
            </p>

          </div>

        </div>

        <div className="border-t border-border pt-4 space-y-4">

          <div className="flex gap-3 items-start">

            <User className="w-4 h-4 text-studio-gold mt-1" />

            <div className="min-w-0">

              <p className="text-xs text-muted-foreground">
                Customer
              </p>

              <p className="text-sm text-white">

                {customer.firstName}{" "}
                {customer.lastName}

              </p>

              {customer.email && (
                <p className="text-xs text-muted-foreground break-all">
                  {customer.email}
                </p>
              )}

            </div>

          </div>

          {showPayment && (
            <div className="flex gap-3 items-start">

              <Music className="w-4 h-4 text-studio-gold mt-1" />

              <div>

                <p className="text-xs text-muted-foreground">
                  Engineer
                </p>

                <p className="text-sm text-white">
                  {engineerName}
                </p>

                <p className="text-xs text-muted-foreground capitalize">

                  {booking.engineerPreference
                    ?.replaceAll("_", " ") ||
                    "Legacy booking"}

                </p>

              </div>

            </div>
          )}

        </div>

        {booking.notes && (
          <div className="rounded-lg border border-border bg-studio-black/50 p-3">

            <p className="text-xs text-muted-foreground mb-2">
              Session Notes
            </p>

            <p className="text-sm text-white whitespace-pre-wrap break-words">
              {booking.notes}
            </p>

          </div>
        )}

        {showPayment && (
          <div className="border-t border-border pt-4 space-y-3 text-sm">

            <div className="flex items-center gap-2 mb-3">

              <Receipt className="w-4 h-4 text-studio-gold" />

              <p className="font-medium text-white">
                Payment Details
              </p>

            </div>

            {booking.hourlyRate != null && (
              <div className="flex justify-between gap-3">

                <span className="text-muted-foreground">
                  Hourly Rate
                </span>

                <span className="text-white">

                  {formatMoney(
                    booking.hourlyRate
                  )}/hr

                </span>

              </div>
            )}

            <div className="flex justify-between gap-3">

              <span className="text-muted-foreground">
                Total
              </span>

              <span className="text-white font-medium">

                {formatMoney(
                  booking.totalPrice ?? 0
                )}

              </span>

            </div>

            <div className="flex justify-between gap-3">

              <span className="text-muted-foreground">

                {booking.status === "cancelled"
                  ? "Original Deposit"
                  : "Deposit Paid"}

              </span>

              <span className="text-white">

                {formatMoney(
                  booking.depositPaid ?? 0
                )}

              </span>

            </div>

            {booking.status !== "cancelled" && (
              <div className="flex justify-between gap-3">

                <span className="text-muted-foreground">
                  Remaining Balance
                </span>

                <span className="text-studio-gold font-semibold">

                  {formatMoney(
                    Math.max(
                      0,
                      (booking.totalPrice ?? 0) -
                        (booking.depositPaid ?? 0)
                    )
                  )}

                </span>

              </div>
            )}

          </div>
        )}

        {actions && (
          <div className="border-t border-border pt-4">

            {actions}

          </div>
        )}

      </CardContent>

    </Card>
  );
}
