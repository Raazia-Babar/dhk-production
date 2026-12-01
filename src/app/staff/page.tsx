
"use client";

import {
  useEffect,
  useState,
} from "react";

import Link from "next/link";

import {
  DashboardLayout,
} from "@/components/shared/dashboard-layout";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import {
  Button,
} from "@/components/ui/button";

import BookingDetailsCard from
  "@/components/shared/booking-details-card";

import {
  getStaffDashboardAction,
} from "@/server/actions/staff-bookings";

import {
  CalendarDays,
  Clock,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from "lucide-react";

type DashboardData = Awaited<
  ReturnType<typeof getStaffDashboardAction>
>;

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function formatTime(time: string) {
  const match = time.match(
    /^(\d{1,2}):(\d{2})$/
  );

  if (!match) return time;

  const hour = Number(match[1]);

  return `${hour % 12 || 12}:${match[2]} ${
    hour >= 12 ? "PM" : "AM"
  }`;
}

export default function StaffDashboard() {
  const [data, setData] =
    useState<DashboardData | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const result =
        await getStaffDashboardAction();

      setData(result);
    } catch {
      setData(null);

      setError(
        "Unable to load your dashboard."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  return (
    <DashboardLayout role="staff">

      <div className="space-y-6">

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div>

            <h1 className="font-heading text-3xl font-bold text-white">

              {data
                ? `Welcome, ${data.staff.firstName}`
                : "Staff Dashboard"}

            </h1>

            <p className="text-muted-foreground mt-1">
              Your studio schedule and availability.
            </p>

          </div>

          <Button
            variant="outline"
            disabled={loading}
            onClick={loadDashboard}
          >

            <RefreshCw className="w-4 h-4 mr-2" />

            Refresh

          </Button>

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
        ) : data ? (
          <>

            <div className="grid sm:grid-cols-3 gap-4">

              {[
                {
                  title: "Today's Sessions",

                  value:
                    data.todayBookings.length,

                  icon: CalendarDays,
                },
                {
                  title: "Upcoming Sessions",

                  value:
                    data.upcomingBookings.length,

                  icon: Clock,
                },
                {
                  title: "Completed Sessions",

                  value:
                    data.completedCount,

                  icon: CheckCircle2,
                },
              ].map((item) => (
                <Card
                  key={item.title}
                  className="bg-studio-dark border-border"
                >

                  <CardContent className="p-5">

                    <div className="flex items-center justify-between gap-3">

                      <div>

                        <p className="text-sm text-muted-foreground">
                          {item.title}
                        </p>

                        <p className="text-3xl font-bold text-white mt-2">
                          {item.value}
                        </p>

                      </div>

                      <item.icon className="w-7 h-7 text-studio-gold" />

                    </div>

                  </CardContent>

                </Card>
              ))}

            </div>

            <div className="grid xl:grid-cols-2 gap-6 items-start">

              <div className="space-y-4">

                <div className="flex justify-between items-center gap-3">

                  <h2 className="font-heading text-lg text-white flex items-center gap-2">

                    <CalendarDays className="w-5 h-5 text-studio-gold" />

                    Today's Bookings

                  </h2>

                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                  >

                    <Link href="/staff/bookings">
                      View All
                    </Link>

                  </Button>

                </div>

                {data.todayBookings.length === 0 ? (
                  <Card className="bg-studio-dark border-border">

                    <CardContent className="p-8 text-center">

                      <CalendarDays className="w-8 h-8 mx-auto text-studio-gold mb-3" />

                      <p className="text-white font-medium">
                        No Sessions Today
                      </p>

                      <p className="text-sm text-muted-foreground mt-2">
                        Your confirmed bookings will
                        appear here.
                      </p>

                    </CardContent>

                  </Card>
                ) : (
                  data.todayBookings.map((row) => (
                    <BookingDetailsCard
                      key={row.booking.id}
                      booking={row.booking}
                      customer={row.customer}
                      service={row.service}
                    />
                  ))
                )}

              </div>

              <Card className="bg-studio-dark border-border">

                <CardContent className="p-6">

                  <div className="flex items-center justify-between gap-3 mb-5">

                    <h2 className="font-heading text-lg text-white flex items-center gap-2">

                      <Clock className="w-5 h-5 text-studio-gold" />

                      Weekly Availability

                    </h2>

                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                    >

                      <Link href="/staff/availability">
                        Edit
                      </Link>

                    </Button>

                  </div>

                  <div className="space-y-2">

                    {[1, 2, 3, 4, 5, 6, 0].map(
                      (day) => {
                        const schedule =
                          data.availability.find(
                            (item) =>
                              item.dayOfWeek === day
                          );

                        return (
                          <div
                            key={day}
                            className="flex justify-between gap-4 py-3 border-b border-border last:border-0 text-sm"
                          >

                            <span className="text-muted-foreground">
                              {DAYS[day]}
                            </span>

                            {schedule?.isAvailable ? (
                              <span className="text-white font-medium text-right">

                                {formatTime(
                                  schedule.startTime
                                )}

                                {" – "}

                                {formatTime(
                                  schedule.endTime
                                )}

                              </span>
                            ) : (
                              <span className="text-muted-foreground">
                                {schedule
                                  ? "Unavailable"
                                  : "Not configured"}
                              </span>
                            )}

                          </div>
                        );
                      }
                    )}

                  </div>

                </CardContent>

              </Card>

            </div>

          </>
        ) : null}

      </div>

    </DashboardLayout>
  );
}
