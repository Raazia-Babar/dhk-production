
"use client";

import {
  useEffect,
  useState,
} from "react";

import {
  DashboardLayout,
} from "@/components/shared/dashboard-layout";

import {
  Button,
} from "@/components/ui/button";

import {
  Input,
} from "@/components/ui/input";

import BookingDetailsCard from
  "@/components/shared/booking-details-card";

import {
  getBookingsAction,
  updateBookingStatusAction,
} from "@/server/actions/admin";
import RefundReconciliationButton from
  "@/components/admin/refund-reconciliation-button";
import {
  Loader2,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
} from "lucide-react";

type BookingRow = Awaited<
  ReturnType<typeof getBookingsAction>
>[number];

type Filter =
  | "all"
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled";

export default function AdminBookingsPage() {
  const [rows, setRows] =
    useState<BookingRow[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [search, setSearch] =
    useState("");

  const [filter, setFilter] =
    useState<Filter>("all");

  const [updating, setUpdating] =
    useState<string | null>(null);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");

  async function loadBookings() {
    setLoading(true);
    setError("");

    try {
      const result = await getBookingsAction();

      setRows(result);
    } catch {
      setRows([]);

      setError(
        "Unable to load bookings."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadBookings();
  }, []);

  async function updateStatus(
    id: string,
    status: "completed" | "cancelled"
  ) {
    if (updating) return;

    const confirmation =
      status === "cancelled"
        ? "Cancel this booking? A verified deposit may be refunded according to the cancellation policy."
        : "Mark this session as completed?";

    if (!window.confirm(confirmation)) {
      return;
    }

    setUpdating(id);
    setError("");
    setMessage("");

    try {
      const result =
        await updateBookingStatusAction(
          id,
          status
        );

      if (!result.success) {
        setError(
          result.error ||
          "Unable to update booking."
        );

        return;
      }

      setMessage(
        "message" in result
          ? result.message ?? "Booking updated successfully."
          : "Booking updated successfully."
      );

      await loadBookings();
    } catch {
      setError(
        "Unable to update booking. Refresh before retrying."
      );
    } finally {
      setUpdating(null);
    }
  }

  const query = search.trim().toLowerCase();

  const filteredRows = rows.filter(
    ({ booking, customer, service, engineer }) => {
      const matchesStatus =
        filter === "all" ||
        booking.status === filter;

      const searchable = [
        booking.referenceCode,

        customer.firstName,

        customer.lastName,

        customer.email,

        service.title,

        engineer?.firstName,

        engineer?.lastName,

        booking.ownEngineerName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        matchesStatus &&
        searchable.includes(query)
      );
    }
  );

  const filters: {
    value: Filter;
    label: string;
  }[] = [
      { value: "all", label: "All" },
      { value: "pending", label: "Pending" },
      { value: "confirmed", label: "Confirmed" },
      { value: "completed", label: "Completed" },
      { value: "cancelled", label: "Cancelled" },
    ];

  return (
    <DashboardLayout role="admin">

      <div className="space-y-6">

        <div className="flex flex-wrap justify-between items-center gap-4">

          <div>

            <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">
              All Bookings
            </h1>

            <p className="text-sm text-muted-foreground mt-1">
              Manage studio sessions, engineers and payments.
            </p>

          </div>

          <Button
            variant="outline"
            disabled={loading || !!updating}
            onClick={loadBookings}
          >

            <RefreshCw className="w-4 h-4 mr-2" />

            Refresh

          </Button>

        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">

          {[
            {
              label: "Total Bookings",
              count: rows.length,
            },
            {
              label: "Pending",
              count: rows.filter(
                (row) =>
                  row.booking.status === "pending"
              ).length,
            },
            {
              label: "Confirmed",
              count: rows.filter(
                (row) =>
                  row.booking.status === "confirmed"
              ).length,
            },
            {
              label: "Completed",
              count: rows.filter(
                (row) =>
                  row.booking.status === "completed"
              ).length,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-border bg-studio-dark p-4"
            >

              <p className="text-xs text-muted-foreground">
                {stat.label}
              </p>

              <p className="text-2xl font-bold text-studio-gold mt-2">
                {stat.count}
              </p>

            </div>
          ))}

        </div>

        <div className="relative">

          <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />

          <Input
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search reference, customer, service or engineer..."
            className="pl-10 bg-studio-dark"
          />

        </div>

        <div className="flex flex-wrap gap-2">

          {filters.map((item) => (
            <Button
              key={item.value}
              size="sm"
              variant={
                filter === item.value
                  ? "default"
                  : "outline"
              }
              onClick={() =>
                setFilter(item.value)
              }
            >
              {item.label}
            </Button>
          ))}

        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            className="rounded-lg border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-400"
          >
            {message}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-20">

            <Loader2 className="w-8 h-8 animate-spin text-studio-gold" />

          </div>
        ) : filteredRows.length === 0 ? (
          <div className="rounded-xl border border-border bg-studio-dark p-10 text-center text-muted-foreground">
            No matching bookings found.
          </div>
        ) : (
          <div className="grid xl:grid-cols-2 gap-5">

            {filteredRows.map((row) => (
              <BookingDetailsCard
                key={row.booking.id}
                booking={row.booking}
                customer={row.customer}
                service={row.service}
                engineer={row.engineer}
                showPayment
                actions={
                  row.booking.status === "pending" ? (
                    <p className="text-xs text-yellow-400">
                      Awaiting verified Stripe payment.
                      Manual confirmation is disabled.
                    </p>
                  ) : row.booking.status === "confirmed" ? (
                    <div className="flex flex-wrap gap-2">

                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!!updating}
                        onClick={() =>
                          updateStatus(
                            row.booking.id,
                            "completed"
                          )
                        }
                      >

                        {updating === row.booking.id ? (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 mr-2 text-green-400" />
                        )}

                        Complete Session

                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!!updating}
                        className="text-red-400 border-red-500/30"
                        onClick={() =>
                          updateStatus(
                            row.booking.id,
                            "cancelled"
                          )
                        }
                      >

                        <XCircle className="w-4 h-4 mr-2" />

                        Cancel Booking

                      </Button>
                      <RefundReconciliationButton
                        bookingId={row.booking.id}
                        onReconciled={loadBookings}
                      />
                    </div>
                  ) : undefined
                }
              />
            ))}

          </div>
        )}

      </div>

    </DashboardLayout>
  );
}
