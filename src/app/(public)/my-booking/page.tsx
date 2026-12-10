"use client";

import {
  useState,
  useEffect,
  type FormEvent,
} from "react";

import Link from "next/link";
import { ReviewForm } from "@/components/shared/engineer-reviews";
import BookingVerification from "@/components/booking/booking-verification";
import { requestBookingVerificationAction, revokeBookingAccessAction } from "@/server/actions/booking-verification";

import {
  Button,
} from "@/components/ui/button";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import {
  Input,
} from "@/components/ui/input";

import {
  Label,
} from "@/components/ui/label";

import {
  Search,
  Calendar,
  Clock,
  User,
  Users,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Receipt,
  ArrowLeft,
  RefreshCw,
  CalendarDays,
} from "lucide-react";

import {
  lookupBookingAction,
} from "@/server/actions/booking";

import {
  rescheduleBookingAction,
} from "@/server/actions/reschedule";

import {
  cancelBookingAction,
} from "@/server/actions/cancellation";

import {
  getRescheduleAvailabilityAction,
} from "@/server/actions/availability";

import {
  motion,
  AnimatePresence,
} from "framer-motion";

import { cn } from "@/lib/utils";

// ─── TYPES ─────────────────────────────────────

type LookupResult = Awaited<
  ReturnType<typeof lookupBookingAction>
>;

type BookingData = NonNullable<
  LookupResult["data"]
>;

type AvailableSlot = {
  time: string;
  endTime: string;
  available: boolean;
  availableEngineerIds: string[];
};

// ─── HELPERS ───────────────────────────────────

function formatPrice(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount / 100);
}

function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString(
    "en-US",
    {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }
  );
}

function getDateString(date: Date | string) {
  return new Date(date)
    .toISOString()
    .slice(0, 10);
}

function getStatusClass(status: string) {
  switch (status) {
    case "confirmed":
      return "bg-green-500/10 text-green-400 border-green-500/20";

    case "pending":
      return "bg-yellow-500/10 text-yellow-400 border-yellow-500/20";

    case "cancelled":
      return "bg-red-500/10 text-red-400 border-red-500/20";

    case "completed":
      return "bg-blue-500/10 text-blue-400 border-blue-500/20";

    default:
      return "bg-white/5 text-white border-white/10";
  }
}

function getEngineerPreferenceLabel(
  preference: string | null
) {
  switch (preference) {
    case "specific":
      return "Specific Engineer";

    case "no_preference":
      return "No Preference";

    case "own_engineer":
      return "Own Engineer";

    default:
      return "Not specified";
  }
}

// ─── MAIN COMPONENT ────────────────────────────

export default function MyBookingPage() {
  const [showVerification, setShowVerification] = useState(false);

  // Lookup state

  const [refCode, setRefCode] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [bookingData, setBookingData] =
    useState<BookingData | null>(null);

  const [isSearching, setIsSearching] =
    useState(false);

  const [error, setError] =
    useState("");

  const [successMessage, setSuccessMessage] =
    useState("");

  // Booking management

  const [isManaging, setIsManaging] =
    useState(false);

  const [actionError, setActionError] =
    useState("");

  // Reschedule modal

  const [showReschedule, setShowReschedule] =
    useState(false);

  const [newDate, setNewDate] =
    useState("");

  const [newTime, setNewTime] =
    useState("");

  const [slots, setSlots] =
    useState<AvailableSlot[]>([]);

  const [isLoadingSlots, setIsLoadingSlots] =
    useState(false);

  const [
    availabilityError,
    setAvailabilityError,
  ] = useState("");

  const [
    availabilityKey,
    setAvailabilityKey,
  ] = useState("");

  const [
    refreshAvailability,
    setRefreshAvailability,
  ] = useState(0);

  // ─── DERIVED VALUES ──────────────────────────

  const booking = bookingData?.booking;

  const bookingId = booking?.id;

  const requestKey = JSON.stringify([
    bookingId,
    newDate,
    refreshAvailability,
  ]);

  const hasCurrentAvailability =
    availabilityKey === requestKey;

  const visibleSlots =
    hasCurrentAvailability ? slots : [];

  const selectedSlot = visibleSlots.find(
    (slot) =>
      slot.time === newTime &&
      slot.available
  );

  const canManage =
    booking?.status === "confirmed";

  const canReschedule =
    canManage &&
    booking.durationMinutes !== null &&
    booking.durationMinutes > 0 &&
    booking.engineerPreference !== null;

  const remainingBalance = booking
    ? Math.max(
      0,
      booking.totalPrice -
      booking.depositPaid
    )
    : 0;

  // ─── LOOKUP BOOKING ──────────────────────────

  async function loadBooking(
    reference: string,
    customerEmail: string
  ) {
    const result = await lookupBookingAction(
      reference.trim().toUpperCase(),
      customerEmail.trim().toLowerCase()
    );

    if (result.success && result.data) {
      setBookingData(result.data);
      setShowVerification(false);
      setError("");

      return true;
    }

    setError(
      result.error ||
      "Unable to find your booking."
    );

    return false;
  }

  async function handleSearch(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (isSearching) return;

    setError("");
    setActionError("");
    setSuccessMessage("");
    setBookingData(null);

    if (
      !refCode.trim() ||
      !email.trim()
    ) {
      setError(
        "Please enter your booking reference and email."
      );

      return;
    }

    setIsSearching(true);

    try {
      const loaded = await loadBooking(refCode, email);
      if (!loaded) {
        const result = await requestBookingVerificationAction({ referenceCode: refCode, email });
        if (!result.success) {
          setError(
            "error" in result
              ? result.error ?? "Unable to request code."
              : "Unable to request code."
          ); return;
        }
        setError("");
        setShowVerification(true);
      }
    } catch {
      setError(
        "Unable to retrieve your booking. Please try again."
      );
    } finally {
      setIsSearching(false);
    }
  }

  // ─── REFRESH CURRENT BOOKING ──────────────────

  async function refreshBooking() {
    try {
      const refreshed = await loadBooking(
        refCode,
        email
      );

      if (!refreshed) {
        setBookingData(null);
      }
    } catch {
      setBookingData(null);

      setError(
        "Your booking could not be refreshed. Please search again."
      );
    }
  }

  // ─── RESET SEARCH ────────────────────────────

  async function resetSearch() {
    if (isManaging) return;

    setShowVerification(false);
    setBookingData(null);
    try { await revokeBookingAccessAction(); } catch { setError("Unable to revoke guest access. Please retry."); return; }
    setError("");
    setActionError("");
    setSuccessMessage("");
    setShowReschedule(false);
    setNewDate("");
    setNewTime("");
    setSlots([]);
    setAvailabilityKey("");
  }

  // ─── OPEN RESCHEDULE MODAL ───────────────────

  function openReschedule() {
    if (
      !booking ||
      !canReschedule ||
      isManaging
    ) {
      return;
    }

    setActionError("");
    setAvailabilityError("");
    setSuccessMessage("");

    setNewDate(
      getDateString(booking.date)
    );

    setNewTime("");
    setSlots([]);
    setAvailabilityKey("");

    setRefreshAvailability(
      (previous) => previous + 1
    );

    setShowReschedule(true);
  }

  function closeReschedule() {
    if (isManaging) return;

    setShowReschedule(false);
    setActionError("");
    setAvailabilityError("");
    setNewTime("");
    setSlots([]);
    setAvailabilityKey("");
    setIsLoadingSlots(false);
  }

  // ─── LOAD RESCHEDULE AVAILABILITY ────────────

  useEffect(() => {
    if (
      !showReschedule ||
      !bookingId ||
      !newDate
    ) {
      return;
    }

    let cancelled = false;

    async function loadAvailability() {
      if (!bookingId) return;

      setIsLoadingSlots(true);
      setAvailabilityError("");
      setNewTime("");
      setSlots([]);

      try {
        const result =
          await getRescheduleAvailabilityAction(
            bookingId,
            newDate
          );

        if (cancelled) return;

        if (result.success) {
          setSlots(result.slots);
        } else {
          setAvailabilityError(
            result.error ||
            "Unable to load available sessions."
          );
        }

        setAvailabilityKey(requestKey);
      } catch {
        if (cancelled) return;

        setAvailabilityError(
          "Unable to load availability. Please try again."
        );

        setAvailabilityKey(requestKey);
      } finally {
        if (!cancelled) {
          setIsLoadingSlots(false);
        }
      }
    }

    void loadAvailability();

    return () => {
      cancelled = true;
    };
  }, [
    showReschedule,
    bookingId,
    newDate,
    requestKey,
  ]);

  // ─── CHANGE RESCHEDULE DATE ──────────────────

  function handleDateChange(date: string) {
    setNewDate(date);
    setNewTime("");
    setSlots([]);
    setAvailabilityKey("");
    setAvailabilityError("");
    setActionError("");
  }

  // ─── CONFIRM RESCHEDULE ───────────────────────

  async function handleReschedule() {
    if (
      !booking ||
      isManaging
    ) {
      return;
    }

    setActionError("");

    if (!newDate) {
      setActionError(
        "Please select a new date."
      );

      return;
    }

    if (
      !selectedSlot ||
      isLoadingSlots
    ) {
      setActionError(
        "Please select an available time slot."
      );

      return;
    }

    setIsManaging(true);

    try {
      // Pass YYYY-MM-DD directly.
      // Do not convert through browser timezone.

      const result =
        await rescheduleBookingAction(
          booking.id,
          newDate,
          newTime
        );

      if (!result.success) {
        setActionError(
          result.error ||
          "Unable to reschedule your booking."
        );

        return;
      }

      setShowReschedule(false);
      setNewTime("");
      setSlots([]);
      setAvailabilityKey("");

      setSuccessMessage(
        "Your booking has been rescheduled successfully."
      );

      await refreshBooking();
    } catch {
      setActionError(
        "Unable to reschedule your booking. Please verify your booking before retrying."
      );
    } finally {
      setIsManaging(false);
    }
  }

  // ─── CANCEL BOOKING ──────────────────────────

  async function handleCancel() {
    if (
      !booking ||
      !canManage ||
      isManaging
    ) {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to cancel your booking? Refunds are subject to the studio's 48-hour cancellation policy."
    );

    if (!confirmed) return;

    setActionError("");
    setSuccessMessage("");
    setIsManaging(true);

    try {
      const result =
        await cancelBookingAction(
          booking.id
        );

      if (!result.success) {
        setActionError(
          result.error ||
          "Unable to cancel your booking."
        );

        return;
      }

      setSuccessMessage(
        "Your booking has been cancelled successfully."
      );

      await refreshBooking();
    } catch {
      setActionError(
        "Unable to complete cancellation. Please contact the studio before retrying."
      );
    } finally {
      setIsManaging(false);
    }
  }

  // ─── RENDER ──────────────────────────────────

  return (
    <div className="bg-studio-black min-h-screen py-16 md:py-20 overflow-hidden relative">

      <div className="container mx-auto px-4 max-w-3xl">

        {/* Page heading */}

        <motion.div
          initial={{
            opacity: 0,
            y: -15,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          className="text-center mb-10"
        >

          <h1 className="font-heading text-3xl md:text-4xl font-bold text-white mb-4">
            Manage Your Booking
          </h1>

          <p className="text-muted-foreground">
            Enter your booking reference and email
            to view or manage your studio session.
          </p>

        </motion.div>

        {/* Success message */}

        {successMessage && (
          <div
            role="status"
            className="mb-5 flex items-start gap-3 rounded-lg border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-400"
          >

            <CheckCircle2 className="w-5 h-5 shrink-0" />

            <span>
              {successMessage}
            </span>

          </div>
        )}

        <AnimatePresence mode="wait">

          {/* ─── BOOKING LOOKUP FORM ─────────── */}

          {showVerification && !bookingData ? (
            <motion.div key="verification" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Card className="bg-studio-dark border-border max-w-md mx-auto">
                <CardContent className="p-6 md:p-8">
                  {error && <p role="alert" className="mb-4 text-sm text-red-400">{error}</p>}
                  <BookingVerification referenceCode={refCode} email={email}
                    onVerified={async () => { await loadBooking(refCode, email); }}
                    onBack={() => { setShowVerification(false); setError(""); }} />
                </CardContent>
              </Card>
            </motion.div>
          ) : !bookingData ? (
            <motion.div
              key="lookup"
              initial={{
                opacity: 0,
                scale: 0.98,
              }}
              animate={{
                opacity: 1,
                scale: 1,
              }}
              exit={{
                opacity: 0,
              }}
            >

              <Card className="bg-studio-dark border-border max-w-md mx-auto shadow-2xl shadow-black/50">

                <CardContent className="p-6 md:p-8">

                  {error && (
                    <div
                      role="alert"
                      className="mb-5 flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400"
                    >

                      <AlertCircle className="w-5 h-5 shrink-0" />

                      {error}

                    </div>
                  )}

                  <form
                    onSubmit={handleSearch}
                    className="space-y-5"
                  >

                    <div className="space-y-2">

                      <Label htmlFor="reference">
                        Booking Reference
                      </Label>

                      <Input
                        id="reference"
                        value={refCode}
                        onChange={(event) =>
                          setRefCode(
                            event.target.value.toUpperCase()
                          )
                        }
                        placeholder="e.g. DHK-8F3A9B"
                        className="bg-studio-black border-border text-white"
                        required
                        maxLength={100}
                        disabled={isSearching}
                      />

                    </div>

                    <div className="space-y-2">

                      <Label htmlFor="booking-email">
                        Email Address
                      </Label>

                      <Input
                        id="booking-email"
                        type="email"
                        value={email}
                        onChange={(event) =>
                          setEmail(
                            event.target.value
                          )
                        }
                        placeholder="Your booking email"
                        autoComplete="email"
                        className="bg-studio-black border-border text-white"
                        required
                        disabled={isSearching}
                      />

                    </div>

                    <Button
                      type="submit"
                      className="w-full h-12"
                      disabled={isSearching}
                    >

                      {isSearching ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Searching...
                        </>
                      ) : (
                        <>
                          <Search className="w-4 h-4 mr-2" />
                          Find My Booking
                        </>
                      )}

                    </Button>

                  </form>

                  <p className="text-xs text-muted-foreground text-center mt-5 leading-relaxed">
                    Your booking reference can be
                    found in your confirmation email.
                  </p>

                  <div className="border-t border-border mt-5 pt-5 text-center">

                    <p className="text-sm text-muted-foreground">
                      Need to manage your booking?
                    </p>

                    <Link
                      href="/login"
                      className="text-sm text-studio-gold hover:underline inline-block mt-2"
                    >
                      Sign in to your account
                    </Link>

                  </div>

                </CardContent>

              </Card>

            </motion.div>
          ) : (
            <motion.div
              key="booking-details"
              initial={{
                opacity: 0,
                y: 10,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              exit={{
                opacity: 0,
              }}
              className="space-y-5"
            >

              {/* Back to search */}

              <Button
                type="button"
                variant="ghost"
                onClick={resetSearch}
                disabled={isManaging}
                className="text-muted-foreground"
              >

                <ArrowLeft className="w-4 h-4 mr-2" />

                Search Another Booking

              </Button>

              {/* ─── BOOKING DETAILS ────────── */}

              <Card className="bg-studio-dark border-border shadow-xl">

                <CardContent className="p-6 md:p-8">

                  {/* Reference and status */}

                  <div className="flex flex-wrap justify-between items-start gap-4 pb-6 border-b border-border">

                    <div>

                      <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
                        Booking Reference
                      </p>

                      <h2 className="font-heading text-2xl font-bold text-studio-gold">
                        {bookingData.booking.referenceCode}
                      </h2>

                    </div>

                    <span
                      className={cn(
                        "px-3 py-1.5 rounded-full border text-xs font-semibold capitalize",
                        getStatusClass(
                          bookingData.booking.status
                        )
                      )}
                    >

                      {bookingData.booking.status}

                    </span>

                  </div>

                  {/* Service */}

                  <div className="py-6">

                    <h3 className="font-heading text-2xl font-bold text-white">
                      {bookingData.service.title}
                    </h3>

                    {bookingData.service.description && (
                      <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                        {bookingData.service.description}
                      </p>
                    )}

                  </div>

                  {/* Session details */}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                    {/* Date */}

                    <div className="rounded-xl border border-border bg-studio-black/50 p-4">

                      <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">

                        <Calendar className="w-4 h-4 text-studio-gold" />

                        Session Date

                      </div>

                      <p className="text-white font-medium text-sm">
                        {formatDate(
                          bookingData.booking.date
                        )}
                      </p>

                    </div>

                    {/* Time */}

                    <div className="rounded-xl border border-border bg-studio-black/50 p-4">

                      <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">

                        <Clock className="w-4 h-4 text-studio-gold" />

                        Session Time

                      </div>

                      <p className="text-white font-medium">
                        {bookingData.booking.timeSlot}
                      </p>

                      <p className="text-xs text-muted-foreground mt-1">
                        Studio local time
                      </p>

                    </div>

                    {/* Duration */}

                    <div className="rounded-xl border border-border bg-studio-black/50 p-4">

                      <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">

                        <Clock className="w-4 h-4 text-studio-gold" />

                        Duration

                      </div>

                      <p className="text-white font-medium">

                        {bookingData.booking.durationMinutes !== null
                          ? `${bookingData.booking.durationMinutes / 60} hours`
                          : "Not specified"}

                      </p>

                    </div>

                    {/* Guests */}

                    <div className="rounded-xl border border-border bg-studio-black/50 p-4">

                      <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">

                        <Users className="w-4 h-4 text-studio-gold" />

                        Number of Guests

                      </div>

                      <p className="text-white font-medium">
                        {bookingData.booking.guestCount ?? 1}
                      </p>

                    </div>

                  </div>

                  {/* Engineer information */}

                  <div className="rounded-xl border border-border bg-studio-black/50 p-5 mt-5">

                    <div className="flex items-center gap-2 mb-4">

                      <User className="w-5 h-5 text-studio-gold" />

                      <h3 className="font-heading font-semibold text-white">
                        Engineer Details
                      </h3>

                    </div>

                    <div className="space-y-4 text-sm">

                      <div className="flex justify-between gap-4">

                        <span className="text-muted-foreground">
                          Preference
                        </span>

                        <span className="text-white text-right">

                          {getEngineerPreferenceLabel(
                            bookingData.booking.engineerPreference
                          )}

                        </span>

                      </div>

                      {bookingData.booking.engineerPreference ===
                        "own_engineer" ? (
                        <div className="flex justify-between gap-4">

                          <span className="text-muted-foreground">
                            Your Engineer
                          </span>

                          <span className="text-white text-right">
                            {bookingData.booking.ownEngineerName ||
                              "Not specified"}
                          </span>

                        </div>
                      ) : (
                        <div className="flex justify-between gap-4">

                          <span className="text-muted-foreground">
                            Assigned Engineer
                          </span>

                          <span className="text-white text-right">

                            {bookingData.engineer
                              ? `${bookingData.engineer.firstName} ${bookingData.engineer.lastName}`
                              : "Not assigned"}

                          </span>

                        </div>
                      )}

                      {bookingData.booking.hourlyRate !== null && (
                        <div className="flex justify-between gap-4">

                          <span className="text-muted-foreground">
                            Hourly Rate
                          </span>

                          <span className="text-studio-gold font-medium">

                            {formatPrice(
                              bookingData.booking.hourlyRate
                            )}
                            /hr

                          </span>

                        </div>
                      )}

                    </div>

                  </div>

                  {/* Add-ons */}

                  {bookingData.addOns.length > 0 && (
                    <div className="mt-5 rounded-xl border border-border p-5">

                      <h3 className="font-heading font-semibold text-white mb-4">
                        Selected Add-ons
                      </h3>

                      <div className="space-y-3 text-sm">

                        {bookingData.addOns.map(
                          (item, index) => (
                            <div
                              key={`${item.title}-${index}`}
                              className="flex justify-between gap-4"
                            >

                              <span className="text-muted-foreground">
                                {item.title}
                              </span>

                              <span className="text-white">
                                {formatPrice(item.price)}
                              </span>

                            </div>
                          )
                        )}

                      </div>

                    </div>
                  )}

                  {/* Notes */}

                  {bookingData.booking.notes && (
                    <div className="mt-5 rounded-xl border border-border p-5">

                      <h3 className="font-heading font-semibold text-white mb-3">
                        Additional Notes
                      </h3>

                      <p className="text-sm text-muted-foreground whitespace-pre-wrap break-words">
                        {bookingData.booking.notes}
                      </p>

                    </div>
                  )}

                </CardContent>

              </Card>

              {/* ─── PAYMENT SUMMARY ────────── */}

              <Card className="bg-studio-dark border-border">

                <CardContent className="p-6 md:p-8">

                  <div className="flex items-center gap-2 mb-6">

                    <Receipt className="w-5 h-5 text-studio-gold" />

                    <h2 className="font-heading text-xl font-bold text-white">
                      Payment Summary
                    </h2>

                  </div>

                  <div className="space-y-4 text-sm">

                    <div className="flex justify-between gap-4">

                      <span className="text-muted-foreground">
                        Total Booking Amount
                      </span>

                      <span className="text-white font-semibold">

                        {formatPrice(
                          bookingData.booking.totalPrice
                        )}

                      </span>

                    </div>

                    <div className="flex justify-between gap-4">

                      <span className="text-muted-foreground">

                        {bookingData.booking.status === "cancelled"
                          ? "Original Deposit Recorded"
                          : "Deposit Paid"}

                      </span>

                      <span className="text-white font-semibold">

                        {formatPrice(
                          bookingData.booking.depositPaid
                        )}

                      </span>

                    </div>

                    {bookingData.booking.status !== "cancelled" && (
                      <div className="border-t border-border pt-5 flex justify-between items-center gap-4">

                        <span className="font-semibold text-white">
                          Remaining Balance
                        </span>

                        <span className="text-2xl font-bold text-studio-gold">

                          {formatPrice(
                            remainingBalance
                          )}

                        </span>

                      </div>
                    )}

                    {bookingData.booking.status === "cancelled" && (
                      <p className="text-sm text-muted-foreground border-t border-border pt-4">
                        This booking has been cancelled.
                        Contact the studio if you need
                        confirmation of your refund status.
                      </p>
                    )}

                  </div>

                </CardContent>

              </Card>

              {/* ─── CUSTOMER DETAILS ───────── */}

              <Card className="bg-studio-dark border-border">

                <CardContent className="p-6 md:p-8">

                  <div className="flex items-center gap-2 mb-5">

                    <User className="w-5 h-5 text-studio-gold" />

                    <h2 className="font-heading text-xl font-bold text-white">
                      Customer Details
                    </h2>

                  </div>

                  <div className="space-y-4 text-sm">

                    <div className="flex justify-between gap-4">

                      <span className="text-muted-foreground">
                        Name
                      </span>

                      <span className="text-white text-right">
                        {bookingData.customer.firstName}{" "}
                        {bookingData.customer.lastName}
                      </span>

                    </div>

                    <div className="flex justify-between gap-4">

                      <span className="text-muted-foreground">
                        Email
                      </span>

                      <span className="text-white text-right break-all">
                        {bookingData.customer.email}
                      </span>

                    </div>

                    {bookingData.customer.phone && (
                      <div className="flex justify-between gap-4">

                        <span className="text-muted-foreground">
                          Phone
                        </span>

                        <span className="text-white text-right">
                          {bookingData.customer.phone}
                        </span>

                      </div>
                    )}

                  </div>

                </CardContent>

              </Card>

              {/* ─── BOOKING MANAGEMENT ─────── */}

              <Card className="bg-studio-dark border-border">

                <CardContent className="p-6 md:p-8">

                  <h2 className="font-heading text-xl font-bold text-white mb-4">
                    Manage Session
                  </h2>

                  {actionError && !showReschedule && (
                    <div
                      role="alert"
                      className="mb-4 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
                    >

                      {actionError}

                    </div>
                  )}

                  {bookingData.booking.status === "pending" && (
                    <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-4 text-sm text-yellow-400">

                      Your booking is awaiting payment
                      confirmation. If you have already
                      paid, please do not make another
                      payment.

                    </div>
                  )}

                  {bookingData.booking.status === "cancelled" && (
                    <p className="text-sm text-muted-foreground">
                      This booking has been cancelled
                      and cannot be modified.
                    </p>
                  )}

                  {bookingData.booking.status === "completed" && (
                    <p className="text-sm text-muted-foreground">
                      This session has been completed.
                    </p>
                  )}

                  {bookingData.booking.status === "completed" && bookingData.engineer && <ReviewForm key={bookingData.booking.id} bookingId={bookingData.booking.id}/>}

                  {canManage && (
                    <>

                      <p className="text-sm text-muted-foreground leading-relaxed mb-5">

                        Rescheduling and cancellation
                        requests must be made at least
                        48 hours before your scheduled
                        session.

                      </p>

                      <div className="rounded-lg border border-border p-4 mb-5">

                        <p className="text-sm text-muted-foreground">

                          Your verified booking access allows you to make eligible changes.

                        </p>

                        <Link
                          href="/login"
                          className="text-sm text-studio-gold hover:underline inline-block mt-2"
                        >

                          Sign in to your account

                        </Link>

                      </div>

                      {!canReschedule && (
                        <p className="text-sm text-yellow-400 mb-5">

                          This older booking requires
                          manual rescheduling. Please
                          contact the studio.

                        </p>
                      )}

                      <div className="flex flex-col sm:flex-row gap-3">

                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1"
                          onClick={openReschedule}
                          disabled={
                            !canReschedule ||
                            isManaging
                          }
                        >

                          <CalendarDays className="w-4 h-4 mr-2" />

                          Reschedule Booking

                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1 border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-400"
                          onClick={handleCancel}
                          disabled={isManaging}
                        >

                          {isManaging &&
                            !showReschedule ? (
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          ) : (
                            <X className="w-4 h-4 mr-2" />
                          )}

                          Cancel Booking

                        </Button>

                      </div>

                    </>
                  )}

                </CardContent>

              </Card>

              {/* Refresh and home */}

              <div className="flex flex-wrap justify-center gap-3">

                <Button
                  type="button"
                  variant="outline"
                  disabled={isManaging}
                  onClick={async () => {
                    setIsManaging(true);
                    setError("");
                    setActionError("");

                    try {
                      await refreshBooking();
                    } finally {
                      setIsManaging(false);
                    }
                  }}
                >

                  <RefreshCw className="w-4 h-4 mr-2" />

                  Refresh Booking

                </Button>

                <Button
                  asChild
                  variant="ghost"
                >

                  <Link href="/">
                    Back to Home
                  </Link>

                </Button>

              </div>

            </motion.div>
          )}

        </AnimatePresence>

      </div>

      {/* ─── RESCHEDULE MODAL ───────────────── */}

      <AnimatePresence>

        {showReschedule && booking && (
          <motion.div
            initial={{
              opacity: 0,
            }}
            animate={{
              opacity: 1,
            }}
            exit={{
              opacity: 0,
            }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          >

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="reschedule-title"
              initial={{
                opacity: 0,
                scale: 0.95,
                y: 15,
              }}
              animate={{
                opacity: 1,
                scale: 1,
                y: 0,
              }}
              exit={{
                opacity: 0,
                scale: 0.95,
              }}
              className="bg-studio-dark border border-border rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl"
            >

              {/* Modal header */}

              <div className="flex justify-between items-start gap-4 mb-5">

                <div>

                  <h3
                    id="reschedule-title"
                    className="text-xl font-heading font-bold text-white"
                  >

                    Reschedule Session

                  </h3>

                  <p className="text-sm text-muted-foreground mt-2">

                    Choose a new date and available
                    time for your existing session.

                  </p>

                </div>

                <button
                  type="button"
                  aria-label="Close reschedule dialog"
                  onClick={closeReschedule}
                  disabled={isManaging}
                  className="text-muted-foreground hover:text-white"
                >

                  <X className="w-5 h-5" />

                </button>

              </div>

              {/* Existing session */}

              <div className="rounded-lg border border-studio-gold/20 bg-studio-gold/5 p-4 mb-5">

                <p className="text-xs text-muted-foreground mb-2">
                  Current Session
                </p>

                <p className="text-white font-medium">
                  {formatDate(booking.date)}
                </p>

                <p className="text-sm text-studio-gold mt-1">

                  {booking.timeSlot}

                  {booking.durationMinutes !== null &&
                    ` · ${booking.durationMinutes / 60} hours`}

                </p>

              </div>

              {/* Action errors */}

              {actionError && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400"
                >

                  {actionError}

                </div>
              )}

              {/* New date */}

              <div className="space-y-2 mb-5">

                <Label htmlFor="reschedule-date">
                  New Session Date
                </Label>

                <Input
                  id="reschedule-date"
                  type="date"
                  value={newDate}
                  onChange={(event) =>
                    handleDateChange(
                      event.target.value
                    )
                  }
                  disabled={isManaging}
                  className="bg-studio-black border-border text-white [color-scheme:dark]"
                />

              </div>

              {/* Available time slots */}

              <div className="space-y-3">

                <Label className="flex items-center gap-2">

                  <Clock className="w-4 h-4 text-studio-gold" />

                  Available Time Slots

                </Label>

                {!newDate ? (
                  <div className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">

                    Select a date to check
                    availability.

                  </div>
                ) : isLoadingSlots ||
                  !hasCurrentAvailability ? (
                  <div className="flex flex-col items-center justify-center py-8 gap-3">

                    <Loader2 className="w-7 h-7 animate-spin text-studio-gold" />

                    <p className="text-sm text-muted-foreground">

                      Checking availability...

                    </p>

                  </div>
                ) : availabilityError ? (
                  <div className="space-y-3">

                    <div
                      role="alert"
                      className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400"
                    >

                      {availabilityError}

                    </div>

                    <div className="flex flex-wrap gap-2">

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setRefreshAvailability(
                            (previous) =>
                              previous + 1
                          )
                        }
                      >

                        <RefreshCw className="w-4 h-4 mr-2" />

                        Try Again

                      </Button>

                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                      >

                        <Link href="/login">

                          Sign In

                        </Link>

                      </Button>

                    </div>

                  </div>
                ) : (
                  <>

                    {!visibleSlots.some(
                      (slot) => slot.available
                    ) && (
                        <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-4 text-sm text-yellow-400">

                          No available sessions for
                          this date. Please select
                          another date.

                        </div>
                      )}

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">

                      {visibleSlots.map(
                        (slot) => (
                          <button
                            type="button"
                            key={slot.time}
                            disabled={
                              !slot.available ||
                              isManaging
                            }
                            onClick={() => {
                              setNewTime(
                                slot.time
                              );

                              setActionError("");
                            }}
                            className={cn(
                              "rounded-lg border p-3 text-center transition-all",
                              !slot.available
                                ? "border-white/5 bg-white/5 opacity-40 cursor-not-allowed"
                                : newTime === slot.time
                                  ? "border-studio-gold bg-studio-gold/10"
                                  : "border-border hover:border-studio-gold"
                            )}
                          >

                            <p className="text-sm font-medium text-white">
                              {slot.time}
                            </p>

                            <p className="text-xs text-muted-foreground mt-1">
                              to {slot.endTime}
                            </p>

                            {!slot.available && (
                              <p className="text-[10px] text-red-400 mt-1">

                                Unavailable

                              </p>
                            )}

                          </button>
                        )
                      )}

                    </div>

                  </>
                )}

              </div>

              {/* Selected session summary */}

              {selectedSlot && (
                <div className="rounded-lg border border-studio-gold/20 bg-studio-gold/5 p-4 mt-5">

                  <p className="text-xs text-muted-foreground mb-2">
                    New Session
                  </p>

                  <p className="text-white font-medium">

                    {formatDate(
                      `${newDate}T00:00:00Z`
                    )}

                  </p>

                  <p className="text-sm text-studio-gold mt-1">

                    {selectedSlot.time}
                    {" – "}
                    {selectedSlot.endTime}

                  </p>

                  <p className="text-xs text-muted-foreground mt-2">

                    Your service, duration and
                    original booking price will
                    remain unchanged.

                  </p>

                </div>
              )}

              {/* Modal actions */}

              <div className="flex gap-3 mt-6 pt-5 border-t border-border">

                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={closeReschedule}
                  disabled={isManaging}
                >

                  Close

                </Button>

                <Button
                  type="button"
                  className="flex-1"
                  onClick={handleReschedule}
                  disabled={
                    isManaging ||
                    isLoadingSlots ||
                    !selectedSlot
                  }
                >

                  {isManaging ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />

                      Updating...
                    </>
                  ) : (
                    "Confirm Reschedule"
                  )}

                </Button>

              </div>

            </motion.div>

          </motion.div>
        )}

      </AnimatePresence>

    </div>
  );
}
