
"use client";

import {
  useState,
  useEffect,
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
  getStaffBookingsAction,
} from "@/server/actions/staff-bookings";

import {
  Loader2,
  RefreshCw,
  CalendarDays,
  Search,
} from "lucide-react";

type BookingRow = Awaited<
  ReturnType<typeof getStaffBookingsAction>
>[number];

type Filter =
  | "all"
  | "confirmed"
  | "completed";

export default function StaffBookingsPage() {
  const [rows, setRows] =
    useState<BookingRow[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [filter, setFilter] =
    useState<Filter>("all");

  async function loadBookings() {
    setLoading(true);
    setError("");

    try {
      const result =
        await getStaffBookingsAction();

      setRows(result);
    } catch {
      setRows([]);

      setError(
        "Unable to load your assigned sessions."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadBookings();
  }, []);

  const query =
    search.trim().toLowerCase();

  const filteredRows = rows.filter(
    ({ booking, customer, service }) => {
      const matchesStatus =
        filter === "all" ||
        booking.status === filter;

      const searchable = [
        booking.referenceCode,

        customer.firstName,

        customer.lastName,

        service.title,
      ]
        .join(" ")
        .toLowerCase();

      return (
        matchesStatus &&
        searchable.includes(query)
      );
    }
  );

  return (
    <DashboardLayout role="staff">

      <div className="space-y-6">

        <div className="flex flex-wrap justify-between items-center gap-4">

          <div>

            <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">
              My Bookings
            </h1>

            <p className="text-muted-foreground text-sm mt-1">
              View your assigned studio sessions.
            </p>

          </div>

          <Button
            variant="outline"
            disabled={loading}
            onClick={loadBookings}
          >

            <RefreshCw className="w-4 h-4 mr-2" />

            Refresh

          </Button>

        </div>

        <div className="relative">

          <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />

          <Input
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search your assigned sessions..."
            className="pl-10 bg-studio-dark"
          />

        </div>

        <div className="flex flex-wrap gap-2">

          {(
            [
              "all",
              "confirmed",
              "completed",
            ] as const
          ).map((item) => (
            <Button
              key={item}
              size="sm"
              variant={
                filter === item
                  ? "default"
                  : "outline"
              }
              className="capitalize"
              onClick={() =>
                setFilter(item)
              }
            >
              {item}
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

        {loading ? (
          <div className="flex justify-center py-20">

            <Loader2 className="w-8 h-8 animate-spin text-studio-gold" />

          </div>
        ) : filteredRows.length === 0 ? (
          <div className="rounded-xl border border-border bg-studio-dark p-10 text-center">

            <CalendarDays className="w-10 h-10 mx-auto text-studio-gold mb-4" />

            <h3 className="font-heading text-white font-semibold">
              No Assigned Sessions
            </h3>

            <p className="text-sm text-muted-foreground mt-2">
              Your assigned confirmed sessions
              will appear here.
            </p>

          </div>
        ) : (
          <div className="grid xl:grid-cols-2 gap-5">

            {filteredRows.map((row) => (
              <BookingDetailsCard
                key={row.booking.id}
                booking={row.booking}
                customer={row.customer}
                service={row.service}
              />
            ))}

          </div>
        )}

      </div>

    </DashboardLayout>
  );
}
