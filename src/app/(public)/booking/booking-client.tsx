
"use client";

import { useState, useEffect } from "react";

import { ProgressBar } from "@/components/booking/progress-bar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Check,
  Clock,
  CalendarDays,
  CreditCard,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Tag,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";

import { motion, AnimatePresence } from "framer-motion";

import {
  validatePromoAction,
} from "@/server/actions/promo";

import {
  getBookingAvailabilityAction,
} from "@/server/actions/availability";

import {
  createBookingAction,
} from "@/server/actions/booking";

import {
  getAvailableBookingServices,
  getBookingHourlyRate,
} from "@/lib/booking-services";

import {
  createBookingSchema,
} from "@/lib/validators";

import EngineerSelection, {
  type Engineer,
  type EngineerService,
  type EngineerPreference,
} from "@/components/booking/engineer-selection";

// ─── CONFIGURATION ─────────────────────────────

const STEPS = [
  "Engineer",
  "Service",
  "Duration",
  "Date & Time",
  "Add-ons",
  "Payment",
];

const DURATIONS = [2, 3, 4, 5, 6, 8];

// Keep false until Stripe test-mode configuration
// and payment reconciliation are verified.

const CHECKOUT_ENABLED =
  process.env.NEXT_PUBLIC_BOOKING_CHECKOUT_ENABLED ===
  "true";

// ─── TYPES ─────────────────────────────────────

type Service = {
  id: string;
  title: string;
  price: number;
  imageUrl: string | null;
  description?: string | null;
};

type AddOn = {
  id: string;
  title: string;
  price: number;
};

type BookingClientProps = {
  dbServices: Service[];
  dbAddOns: AddOn[];
  dbEngineers: Engineer[];
  dbEngineerServices: EngineerService[];
};

type AvailableSlot = {
  time: string;
  endTime: string;
  available: boolean;
  availableEngineerIds: string[];
};

type AppliedPromo = {
  code: string;
  discount: number;
};

// ─── HELPERS ───────────────────────────────────

const formatPrice = (cents: number) =>
  `$${(cents / 100).toFixed(2)}`;

const selectionClass = (selected: boolean) =>
  cn(
    "relative w-full rounded-xl border p-5",
    "text-left transition-all duration-200",
    selected
      ? "border-studio-gold bg-studio-gold/10"
      : "border-white/10 bg-white/5 hover:border-studio-gold/60"
  );

// ─── MAIN COMPONENT ────────────────────────────

export default function BookingClient({
  dbServices,
  dbAddOns,
  dbEngineers,
  dbEngineerServices,
}: BookingClientProps) {
  // Navigation

  const [currentStep, setCurrentStep] =
    useState(1);

  // Engineer

  const [
    engineerPreference,
    setEngineerPreference,
  ] = useState<EngineerPreference | null>(null);

  const [
    selectedEngineer,
    setSelectedEngineer,
  ] = useState<string | null>(null);

  // Service

  const [
    selectedService,
    setSelectedService,
  ] = useState<string | null>(null);

  // Duration

  const [
    durationMinutes,
    setDurationMinutes,
  ] = useState(120);

  // Date and time

  const [
    selectedDate,
    setSelectedDate,
  ] = useState("");

  const [
    selectedTime,
    setSelectedTime,
  ] = useState<string | null>(null);

  const [slots, setSlots] =
    useState<AvailableSlot[]>([]);

  const [
    isLoadingSlots,
    setIsLoadingSlots,
  ] = useState(false);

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

  // Add-ons

  const [
    selectedAddOns,
    setSelectedAddOns,
  ] = useState<string[]>([]);

  // Customer details

  const [firstName, setFirstName] =
    useState("");

  const [lastName, setLastName] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [phone, setPhone] =
    useState("");

  const [guestCount, setGuestCount] =
    useState(1);

  const [
    ownEngineerName,
    setOwnEngineerName,
  ] = useState("");

  const [notes, setNotes] =
    useState("");

  // Promo

  const [promoCode, setPromoCode] =
    useState("");

  const [appliedPromo, setAppliedPromo] =
    useState<AppliedPromo | null>(null);

  const [promoError, setPromoError] =
    useState("");

  const [
    isCheckingPromo,
    setIsCheckingPromo,
  ] = useState(false);

  // Checkout

  const [isSubmitting, setIsSubmitting] =
    useState(false);

  const [error, setError] =
    useState("");

  // ─── SERVICE FILTERING ───────────────────────

  const availableServices =
    getAvailableBookingServices(
      dbServices,
      dbEngineers,
      dbEngineerServices,
      engineerPreference,
      selectedEngineer
    );

  const service = availableServices.find(
    (item) => item.id === selectedService
  );

  const engineer = dbEngineers.find(
    (item) => item.id === selectedEngineer
  );

  // ─── AVAILABILITY REQUEST KEY ────────────────

  const requestKey = JSON.stringify([
    selectedService,
    engineerPreference,
    selectedEngineer,
    durationMinutes,
    selectedDate,
    refreshAvailability,
  ]);

  const hasCurrentAvailability =
    availabilityKey === requestKey;

  const visibleSlots =
    hasCurrentAvailability ? slots : [];

  const selectedSlot =
    visibleSlots.find(
      (slot) =>
        slot.time === selectedTime &&
        slot.available
    );

  const getHourlyRate = (
    selected: Service
  ) =>
    getBookingHourlyRate(
      selected,
      dbEngineerServices,
      engineerPreference,
      selectedEngineer,
      engineerPreference === "no_preference" && selected.id === selectedService ? selectedSlot?.availableEngineerIds : undefined
    ) ?? 0;

  // ─── PRICING ─────────────────────────────────

  const hourlyRate = service
    ? getHourlyRate(service)
    : 0;

  const sessionPrice = Math.round(
    (hourlyRate * durationMinutes) / 60
  );

  const addOnsPrice =
    selectedAddOns.reduce(
      (total, id) =>
        total +
        (
          dbAddOns.find(
            (item) => item.id === id
          )?.price ?? 0
        ),
      0
    );

  const subtotal =
    sessionPrice + addOnsPrice;

  const discountAmount = appliedPromo
    ? Math.round(
        subtotal *
          (appliedPromo.discount / 100)
      )
    : 0;

  const totalPrice = Math.max(
    0,
    subtotal - discountAmount
  );

  const deposit = Math.round(
    totalPrice * 0.5
  );

  const balance = totalPrice - deposit;

  // ─── LOAD REAL AVAILABILITY ──────────────────

  useEffect(() => {
    if (
      !selectedDate ||
      !selectedService ||
      !engineerPreference
    ) {
      return;
    }

    let cancelled = false;

    async function loadAvailability() {
      if (
        !selectedService ||
        !engineerPreference
      ) {
        return;
      }

      setIsLoadingSlots(true);
      setAvailabilityError("");
      setSelectedTime(null);
      setSlots([]);

      try {
        const result =
          await getBookingAvailabilityAction({
            serviceId: selectedService,

            engineerPreference,

            engineerId:
              selectedEngineer ?? null,

            durationMinutes,

            date: selectedDate,
          });

        if (cancelled) return;

        if (!result.success) {
          setAvailabilityError(
            result.error ||
              "Unable to load availability."
          );

          setSlots([]);
        } else {
          setSlots(result.slots);
        }

        setAvailabilityKey(requestKey);
      } catch {
        if (cancelled) return;

        setAvailabilityError(
          "Unable to load time slots. Please try again."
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
    selectedDate,
    selectedService,
    engineerPreference,
    selectedEngineer,
    durationMinutes,
    requestKey,
  ]);

  // ─── RESET DATE AND TIME ─────────────────────

  function resetDateAndTime() {
    setSelectedDate("");
    setSelectedTime(null);
    setSlots([]);
    setAvailabilityKey("");
    setAvailabilityError("");
    setIsLoadingSlots(false);
  }

  // ─── ENGINEER SELECTION ──────────────────────

  function handleEngineerSelect(
    preference: EngineerPreference,
    engineerId: string | null
  ) {
    setEngineerPreference(preference);
    setSelectedEngineer(engineerId);
    setSelectedService(null);
    setSelectedAddOns([]);
    setError("");

    resetDateAndTime();

    if (preference !== "own_engineer") {
      setOwnEngineerName("");
    }
  }

  // ─── SERVICE SELECTION ───────────────────────

  function handleServiceSelect(
    serviceId: string
  ) {
    setSelectedService(serviceId);
    setSelectedAddOns([]);
    setError("");

    resetDateAndTime();
  }

  // ─── DURATION SELECTION ──────────────────────

  function handleDurationSelect(
    hours: number
  ) {
    setDurationMinutes(hours * 60);
    setError("");

    resetDateAndTime();
  }

  // ─── DATE SELECTION ──────────────────────────

  function handleDateSelect(
    date: string
  ) {
    setSelectedDate(date);
    setSelectedTime(null);
    setSlots([]);
    setAvailabilityKey("");
    setAvailabilityError("");
    setError("");
  }

  // ─── ADD-ONS ─────────────────────────────────

  function toggleAddOn(id: string) {
    setSelectedAddOns((previous) =>
      previous.includes(id)
        ? previous.filter(
            (item) => item !== id
          )
        : [...previous, id]
    );
  }

  // ─── PROMO VALIDATION ────────────────────────

  async function handleApplyPromo() {
    const code = promoCode
      .trim()
      .toUpperCase();

    if (!code || isCheckingPromo) return;

    setIsCheckingPromo(true);
    setPromoError("");

    try {
      const result =
        await validatePromoAction(code);

      if (
        result.success &&
        typeof result.discount === "number" &&
        result.discount >= 0 &&
        result.discount <= 100
      ) {
        setAppliedPromo({
          code,
          discount: result.discount,
        });

        setPromoCode("");
      } else {
        setPromoError(
          result.error ||
            "Invalid promo code."
        );
      }
    } catch {
      setPromoError(
        "Unable to validate promo code."
      );
    } finally {
      setIsCheckingPromo(false);
    }
  }

  function removePromo() {
    setAppliedPromo(null);
    setPromoCode("");
    setPromoError("");
  }

  // ─── NAVIGATION ──────────────────────────────

  const canContinue =
    currentStep === 1
      ? !!engineerPreference &&
        (
          engineerPreference !== "specific" ||
          !!selectedEngineer
        )
      : currentStep === 2
      ? !!service && hourlyRate > 0
      : currentStep === 3
      ? DURATIONS.includes(
          durationMinutes / 60
        )
      : currentStep === 4
      ? !!selectedDate &&
        !!selectedSlot &&
        !isLoadingSlots
      : true;

  function handleNext() {
    if (
      !canContinue ||
      isSubmitting
    ) {
      return;
    }

    setError("");

    setCurrentStep((previous) =>
      Math.min(
        previous + 1,
        STEPS.length
      )
    );
  }

  function handleBack() {
    if (isSubmitting) return;

    setError("");

    setCurrentStep((previous) =>
      Math.max(previous - 1, 1)
    );
  }

  // ─── CREATE BOOKING AND CHECKOUT ──────────────

  async function handleCheckout() {
    if (
      !CHECKOUT_ENABLED ||
      isSubmitting
    ) {
      return;
    }

    setError("");

    if (
      !selectedService ||
      !engineerPreference ||
      !selectedDate ||
      !selectedTime ||
      !selectedSlot
    ) {
      setError(
        "Please complete your booking selection."
      );

      setCurrentStep(4);

      return;
    }

    const payload = {
      serviceId: selectedService,
      expectedTotalPrice: totalPrice,
      expectedHourlyRate: hourlyRate,

      engineerPreference,

      engineerId:
        selectedEngineer ?? null,

      durationMinutes,

      date: selectedDate,

      timeSlot: selectedTime,

      firstName: firstName.trim(),

      lastName: lastName.trim(),

      email: email.trim(),

      phone: phone.trim(),

      guestCount,

      ownEngineerName:
        engineerPreference ===
        "own_engineer"
          ? ownEngineerName.trim()
          : undefined,

      notes: notes.trim(),

      addOnIds: selectedAddOns,

      promoCode: appliedPromo?.code,
    };

    // Client-side validation.
    // Server repeats all validation.

    const parsed =
      createBookingSchema.safeParse(payload);

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ||
          "Please check your booking details."
      );

      return;
    }

    if (deposit < 50) {
      setError(
        "The minimum deposit is $0.50."
      );

      return;
    }

    setIsSubmitting(true);

    try {
      const result =
        await createBookingAction(
          parsed.data
        );

      if (
        result.success &&
        result.checkoutUrl
      ) {
        window.location.assign(
          result.checkoutUrl
        );

        return;
      }

      setError(
        result.error ||
          "Unable to create your booking."
      );
    } catch {
      setError(
        "Unable to initialize checkout. Please contact the studio before retrying."
      );
    }

    setIsSubmitting(false);
  }

  // ─── SUMMARY LABELS ──────────────────────────

  const engineerLabel =
    engineerPreference === "no_preference"
      ? "No Preference"
      : engineerPreference === "own_engineer"
      ? "Own Engineer"
      : engineer
      ? `${engineer.firstName} ${engineer.lastName}`
      : "Not selected";

  const selectedDateLabel = selectedDate
    ? new Date(
        `${selectedDate}T00:00:00Z`
      ).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";

  // ─── RENDER ──────────────────────────────────

  return (
    <div className="bg-studio-black min-h-screen py-6 md:py-10">

      <div className="container mx-auto px-4 max-w-6xl">

        {/* Page heading */}

        <div className="mb-6">

          <h1 className="font-heading text-2xl md:text-3xl font-bold text-white mb-2">
            Book Your Session
          </h1>

          <p className="text-sm text-muted-foreground">
            Customize your studio booking.
          </p>

        </div>

        <ProgressBar
          currentStep={currentStep}
          steps={STEPS}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">

          {/* Main booking content */}

          <div className="lg:col-span-2">

            <Card className="bg-studio-dark border-white/10">

              <CardContent className="p-5 md:p-7">

                <AnimatePresence mode="wait">

                  <motion.div
                    key={currentStep}
                    initial={{
                      opacity: 0,
                      x: 15,
                    }}
                    animate={{
                      opacity: 1,
                      x: 0,
                    }}
                    exit={{
                      opacity: 0,
                      x: -15,
                    }}
                    transition={{
                      duration: 0.2,
                    }}
                  >

                    {/* STEP 1 — ENGINEER */}

                    {currentStep === 1 && (
                      <EngineerSelection
                        engineers={dbEngineers}
                        engineerServices={
                          dbEngineerServices
                        }
                        selectedEngineer={
                          selectedEngineer
                        }
                        preference={
                          engineerPreference
                        }
                        onSelect={
                          handleEngineerSelect
                        }
                      />
                    )}

                    {/* STEP 2 — SERVICE */}

                    {currentStep === 2 && (
                      <div className="space-y-5">

                        <div>

                          <h2 className="font-heading text-2xl font-bold text-white">
                            Select Your Service
                          </h2>

                          <p className="text-sm text-muted-foreground mt-2">
                            Services available for{" "}
                            {engineerLabel}.
                          </p>

                        </div>

                        {availableServices.length ===
                          0 && (
                          <div className="rounded-xl border border-white/10 p-6 text-center text-muted-foreground">
                            No services are currently
                            available for this selection.
                          </div>
                        )}

                        <div className="grid gap-4 sm:grid-cols-2">

                          {availableServices.map(
                            (item) => (
                              <button
                                type="button"
                                key={item.id}
                                className={
                                  selectionClass(
                                    selectedService ===
                                      item.id
                                  )
                                }
                                onClick={() =>
                                  handleServiceSelect(
                                    item.id
                                  )
                                }
                              >

                                {item.imageUrl && (
                                  <div
                                    className="h-36 rounded-lg bg-cover bg-center mb-4"
                                    style={{
                                      backgroundImage:
                                        `url("${item.imageUrl}")`,
                                    }}
                                  />
                                )}

                                <div className="flex items-start justify-between gap-3">

                                  <h3 className="font-heading font-semibold text-white">
                                    {item.title}
                                  </h3>

                                  {selectedService ===
                                    item.id && (
                                    <Check className="w-5 h-5 text-studio-gold shrink-0" />
                                  )}

                                </div>

                                <p className="text-studio-gold font-bold mt-2">
                                  {engineerPreference === "no_preference" && !selectedSlot ? "From " : ""}{formatPrice(
                                    getHourlyRate(item)
                                  )}
                                  /hr
                                </p>

                                {item.description && (
                                  <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                                    {item.description}
                                  </p>
                                )}

                              </button>
                            )
                          )}

                        </div>

                      </div>
                    )}

                    {/* STEP 3 — DURATION */}

                    {currentStep === 3 && (
                      <div className="space-y-5">

                        <div>

                          <h2 className="font-heading text-2xl font-bold text-white">
                            Select Session Duration
                          </h2>

                          <p className="text-sm text-muted-foreground mt-2">
                            How long would you like
                            to book the studio?
                          </p>

                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">

                          {DURATIONS.map((hours) => (
                            <button
                              type="button"
                              key={hours}
                              onClick={() =>
                                handleDurationSelect(
                                  hours
                                )
                              }
                              className={cn(
                                selectionClass(
                                  durationMinutes ===
                                    hours * 60
                                ),
                                "text-center"
                              )}
                            >

                              <Clock className="w-6 h-6 text-studio-gold mx-auto mb-3" />

                              <p className="text-xl font-bold text-white">
                                {hours} Hours
                              </p>

                              <p className="text-sm text-studio-gold mt-2">
                                {formatPrice(
                                  hourlyRate * hours
                                )}
                              </p>

                            </button>
                          ))}

                        </div>

                      </div>
                    )}

                    {/* STEP 4 — DATE AND TIME */}

                    {currentStep === 4 && (
                      <div className="space-y-6">

                        <div>

                          <h2 className="font-heading text-2xl font-bold text-white">
                            Choose Date & Time
                          </h2>

                          <p className="text-sm text-muted-foreground mt-2">
                            Select an available time
                            for your{" "}
                            {durationMinutes / 60}
                            -hour session.
                          </p>

                        </div>

                        <div className="space-y-3">

                          <Label
                            htmlFor="booking-date"
                            className="flex items-center gap-2"
                          >
                            <CalendarDays className="w-4 h-4 text-studio-gold" />
                            Session Date
                          </Label>

                          <Input
                            id="booking-date"
                            type="date"
                            value={selectedDate}
                            onChange={(event) =>
                              handleDateSelect(
                                event.target.value
                              )
                            }
                            className="bg-black/30 border-white/10 text-white h-12"
                          />

                          <p className="text-xs text-muted-foreground">
                            All session times are based
                            on the studio&apos;s local
                            time.
                          </p>

                        </div>

                        <div className="space-y-3">

                          <Label className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-studio-gold" />
                            Available Time Slots
                          </Label>

                          {!selectedDate ? (
                            <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-muted-foreground">
                              Select a date to view
                              available time slots.
                            </div>
                          ) : isLoadingSlots ||
                            !hasCurrentAvailability ? (
                            <div className="flex flex-col items-center py-10 gap-3">

                              <Loader2 className="w-7 h-7 animate-spin text-studio-gold" />

                              <p className="text-sm text-muted-foreground">
                                Checking availability...
                              </p>

                            </div>
                          ) : availabilityError ? (
                            <div className="space-y-3">

                              <p className="text-sm text-red-400">
                                {availabilityError}
                              </p>

                              <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                  setRefreshAvailability(
                                    (value) =>
                                      value + 1
                                  )
                                }
                              >
                                Try Again
                              </Button>

                            </div>
                          ) : (
                            <>

                              {!visibleSlots.some(
                                (slot) =>
                                  slot.available
                              ) && (
                                <p className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-4 text-sm text-yellow-400">
                                  No available sessions
                                  for this date.
                                  Please choose another
                                  date.
                                </p>
                              )}

                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">

                                {visibleSlots.map(
                                  (slot) => (
                                    <button
                                      type="button"
                                      key={slot.time}
                                      disabled={
                                        !slot.available
                                      }
                                      onClick={() => {
                                        setSelectedTime(
                                          slot.time
                                        );
                                        setError("");
                                      }}
                                      className={cn(
                                        "rounded-lg border p-3 text-center transition-all",
                                        !slot.available
                                          ? "border-white/5 bg-white/5 opacity-40 cursor-not-allowed"
                                          : selectedTime ===
                                            slot.time
                                          ? "border-studio-gold bg-studio-gold/10"
                                          : "border-white/10 hover:border-studio-gold"
                                      )}
                                    >

                                      <p className="font-medium text-sm text-white">
                                        {slot.time}
                                      </p>

                                      <p className="text-xs text-muted-foreground mt-1">
                                        to {slot.endTime}
                                      </p>

                                      {slot.available && service && engineerPreference === "no_preference" && (
                                        <p className="text-xs text-studio-gold">{formatPrice(getBookingHourlyRate(service, dbEngineerServices, engineerPreference, null, slot.availableEngineerIds) ?? 0)}/hr</p>
                                      )}
                                      {!slot.available && (
                                        <p className="text-[10px] mt-1 text-red-400">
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

                      </div>
                    )}

                    {/* STEP 5 — ADD-ONS */}

                    {currentStep === 5 && (
                      <div className="space-y-5">

                        <div>

                          <h2 className="font-heading text-2xl font-bold text-white">
                            Enhance Your Session
                          </h2>

                          <p className="text-sm text-muted-foreground mt-2">
                            Choose optional add-ons
                            for your booking.
                          </p>

                        </div>

                        {dbAddOns.length === 0 && (
                          <p className="text-sm text-muted-foreground">
                            No additional services
                            are currently available.
                          </p>
                        )}

                        <div className="space-y-3">

                          {dbAddOns.map((item) => {
                            const selected =
                              selectedAddOns.includes(
                                item.id
                              );

                            return (
                              <button
                                type="button"
                                key={item.id}
                                onClick={() =>
                                  toggleAddOn(item.id)
                                }
                                className={
                                  selectionClass(
                                    selected
                                  )
                                }
                              >

                                <div className="flex items-center justify-between gap-4">

                                  <div className="flex items-center gap-3">

                                    <div className={cn(
                                      "w-5 h-5 rounded border flex items-center justify-center",
                                      selected
                                        ? "bg-studio-gold border-studio-gold"
                                        : "border-white/30"
                                    )}>

                                      {selected && (
                                        <Check className="w-4 h-4 text-black" />
                                      )}

                                    </div>

                                    <span className="font-medium text-white">
                                      {item.title}
                                    </span>

                                  </div>

                                  <span className="font-semibold text-studio-gold">
                                    +{formatPrice(
                                      item.price
                                    )}
                                  </span>

                                </div>

                              </button>
                            );
                          })}

                        </div>

                        <p className="text-xs text-muted-foreground">
                          Add-ons are optional.
                          You can continue without
                          selecting any.
                        </p>

                      </div>
                    )}

                    {/* STEP 6 — PAYMENT */}

                    {currentStep === 6 && (
                      <div className="space-y-6">

                        <div>

                          <h2 className="font-heading text-2xl font-bold text-white">
                            Your Details & Payment
                          </h2>

                          <p className="text-sm text-muted-foreground mt-2">
                            Enter your information
                            to complete your booking.
                          </p>

                        </div>

                        <fieldset
                          disabled={isSubmitting}
                          className="space-y-5"
                        >

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                            <div className="space-y-2">

                              <Label htmlFor="firstName">
                                First Name *
                              </Label>

                              <Input
                                id="firstName"
                                value={firstName}
                                onChange={(event) =>
                                  setFirstName(
                                    event.target.value
                                  )
                                }
                                placeholder="First name"
                                autoComplete="given-name"
                              />

                            </div>

                            <div className="space-y-2">

                              <Label htmlFor="lastName">
                                Last Name *
                              </Label>

                              <Input
                                id="lastName"
                                value={lastName}
                                onChange={(event) =>
                                  setLastName(
                                    event.target.value
                                  )
                                }
                                placeholder="Last name"
                                autoComplete="family-name"
                              />

                            </div>

                            <div className="space-y-2">

                              <Label htmlFor="email">
                                Email Address *
                              </Label>

                              <Input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(event) =>
                                  setEmail(
                                    event.target.value
                                  )
                                }
                                placeholder="you@example.com"
                                autoComplete="email"
                              />

                            </div>

                            <div className="space-y-2">

                              <Label htmlFor="phone">
                                Phone Number
                              </Label>

                              <Input
                                id="phone"
                                type="tel"
                                value={phone}
                                onChange={(event) =>
                                  setPhone(
                                    event.target.value
                                  )
                                }
                                placeholder="Phone number"
                                autoComplete="tel"
                              />

                            </div>

                          </div>

                          <div className="space-y-2">

                            <Label htmlFor="guestCount">
                              Number of Guests
                            </Label>

                            <Input
                              id="guestCount"
                              type="number"
                              min={1}
                              max={100}
                              value={guestCount}
                              onChange={(event) =>
                                setGuestCount(
                                  Number(
                                    event.target.value
                                  )
                                )
                              }
                            />

                          </div>

                          {engineerPreference ===
                            "own_engineer" && (
                            <div className="space-y-2">

                              <Label htmlFor="ownEngineerName">
                                Your Engineer&apos;s Name *
                              </Label>

                              <Input
                                id="ownEngineerName"
                                value={ownEngineerName}
                                onChange={(event) =>
                                  setOwnEngineerName(
                                    event.target.value
                                  )
                                }
                                placeholder="Enter engineer name"
                              />

                            </div>
                          )}

                          <div className="space-y-2">

                            <Label htmlFor="notes">
                              Additional Notes
                            </Label>

                            <textarea
                              id="notes"
                              value={notes}
                              maxLength={2000}
                              onChange={(event) =>
                                setNotes(
                                  event.target.value
                                )
                              }
                              placeholder="Any special requests?"
                              rows={4}
                              className="w-full rounded-lg border border-white/10 bg-black/30 p-3 text-sm text-white outline-none focus:border-studio-gold"
                            />

                          </div>

                          {/* Promo code */}

                          <div className="space-y-3">

                            <Label className="flex items-center gap-2">
                              <Tag className="w-4 h-4 text-studio-gold" />
                              Promo Code
                            </Label>

                            {appliedPromo ? (
                              <div className="flex items-center justify-between rounded-lg border border-green-500/20 bg-green-500/5 p-3">

                                <div>

                                  <p className="text-sm font-semibold text-green-400">
                                    {appliedPromo.code}
                                  </p>

                                  <p className="text-xs text-green-400">
                                    {appliedPromo.discount}
                                    % discount applied
                                  </p>

                                </div>

                                <button
                                  type="button"
                                  aria-label="Remove promo code"
                                  onClick={removePromo}
                                >
                                  <X className="w-4 h-4 text-muted-foreground" />
                                </button>

                              </div>
                            ) : (
                              <div className="flex gap-2">

                                <Input
                                  value={promoCode}
                                  onChange={(event) =>
                                    setPromoCode(
                                      event.target.value
                                    )
                                  }
                                  placeholder="Enter promo code"
                                />

                                <Button
                                  type="button"
                                  variant="outline"
                                  disabled={
                                    isCheckingPromo ||
                                    !promoCode.trim()
                                  }
                                  onClick={
                                    handleApplyPromo
                                  }
                                >
                                  {isCheckingPromo ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    "Apply"
                                  )}
                                </Button>

                              </div>
                            )}

                            {promoError && (
                              <p className="text-xs text-red-400">
                                {promoError}
                              </p>
                            )}

                          </div>

                        </fieldset>

                        {/* Deposit information */}

                        <div className="rounded-xl border border-studio-gold/20 bg-studio-gold/5 p-5">

                          <div className="flex items-center gap-2 mb-3">

                            <CreditCard className="w-5 h-5 text-studio-gold" />

                            <h3 className="font-semibold text-white">
                              Secure Payment
                            </h3>

                          </div>

                          <p className="text-sm text-muted-foreground">
                            A 50% deposit is required
                            to confirm your booking.
                            Payment is processed
                            securely through Stripe.
                          </p>

                          <p className="text-2xl font-bold text-studio-gold mt-4">
                            {formatPrice(deposit)}
                          </p>

                          <p className="text-xs text-muted-foreground mt-1">
                            Deposit payable now
                          </p>

                        </div>

                      </div>
                    )}

                  </motion.div>

                </AnimatePresence>

                {/* General error */}

                {error && (
                  <div
                    role="alert"
                    className="mt-5 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
                  >
                    {error}
                  </div>
                )}

                {/* Navigation buttons */}

                <div className="flex justify-between items-center gap-4 mt-8 pt-5 border-t border-white/10">

                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleBack}
                    disabled={
                      currentStep === 1 ||
                      isSubmitting
                    }
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    Back
                  </Button>

                  {currentStep < STEPS.length ? (
                    <Button
                      type="button"
                      disabled={!canContinue}
                      onClick={handleNext}
                    >
                      Continue
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      disabled={
                        !CHECKOUT_ENABLED ||
                        isSubmitting ||
                        isCheckingPromo ||
                        !selectedSlot
                      }
                      onClick={handleCheckout}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                          Processing...
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4 mr-2" />
                          Pay {formatPrice(deposit)}
                        </>
                      )}
                    </Button>
                  )}

                </div>

                {currentStep === 6 &&
                  !CHECKOUT_ENABLED && (
                    <p className="mt-4 text-xs text-center text-muted-foreground">
                      Checkout is temporarily
                      disabled during system testing.
                    </p>
                  )}

              </CardContent>

            </Card>

          </div>

          {/* BOOKING SUMMARY SIDEBAR */}

          <div className="lg:col-span-1">

            <Card className="bg-studio-dark border-white/10 lg:sticky lg:top-24">

              <CardContent className="p-5 space-y-5">

                <h2 className="font-heading text-xl font-bold text-white">
                  Booking Summary
                </h2>

                <div className="space-y-4 text-sm">

                  <div>

                    <p className="text-xs text-muted-foreground">
                      Engineer
                    </p>

                    <p className="text-white font-medium mt-1">
                      {engineerLabel}
                    </p>

                  </div>

                  {service && (
                    <div>

                      <p className="text-xs text-muted-foreground">
                        Service
                      </p>

                      <p className="text-white font-medium mt-1">
                        {service.title}
                      </p>

                    </div>
                  )}

                  {service && (
                    <div className="flex justify-between gap-3">

                      <span className="text-muted-foreground">
                        Duration
                      </span>

                      <span className="text-white">
                        {durationMinutes / 60} hours
                      </span>

                    </div>
                  )}

                  {selectedDate && (
                    <div className="flex justify-between gap-3">

                      <span className="text-muted-foreground">
                        Date
                      </span>

                      <span className="text-white text-right">
                        {selectedDateLabel}
                      </span>

                    </div>
                  )}

                  {selectedSlot && (
                    <div className="flex justify-between gap-3">

                      <span className="text-muted-foreground">
                        Time
                      </span>

                      <span className="text-white text-right">
                        {selectedSlot.time}
                        {" – "}
                        {selectedSlot.endTime}
                      </span>

                    </div>
                  )}

                </div>

                <div className="border-t border-white/10 pt-5 space-y-3 text-sm">

                  <div className="flex justify-between">

                    <span className="text-muted-foreground">
                      {engineerPreference === "no_preference" && !selectedSlot ? "Estimated hourly rate (from)" : "Hourly rate (studio included)"}
                    </span>

                    <span className="text-white">
                      {formatPrice(hourlyRate)}
                    </span>

                  </div>

                  <div className="flex justify-between">

                    <span className="text-muted-foreground">
                      Session Price
                    </span>

                    <span className="text-white">
                      {formatPrice(sessionPrice)}
                    </span>

                  </div>

                  {selectedAddOns.map((id) => {
                    const item = dbAddOns.find(
                      (addon) => addon.id === id
                    );

                    if (!item) return null;

                    return (
                      <div
                        key={id}
                        className="flex justify-between gap-3"
                      >

                        <span className="text-muted-foreground">
                          {item.title}
                        </span>

                        <span className="text-white">
                          {formatPrice(item.price)}
                        </span>

                      </div>
                    );
                  })}

                  <div className="flex justify-between">

                    <span className="text-muted-foreground">
                      Subtotal
                    </span>

                    <span className="text-white">
                      {formatPrice(subtotal)}
                    </span>

                  </div>

                  {appliedPromo && (
                    <div className="flex justify-between text-green-400">

                      <span>
                        Discount ({appliedPromo.discount}%)
                      </span>

                      <span>
                        -{formatPrice(discountAmount)}
                      </span>

                    </div>
                  )}

                </div>

                <div className="border-t border-white/10 pt-4 flex justify-between items-center">

                  <span className="font-semibold text-white">
                    Total
                  </span>

                  <span className="text-2xl font-bold text-studio-gold">
                    {formatPrice(totalPrice)}
                  </span>

                </div>

                <div className="rounded-xl border border-studio-gold/20 bg-studio-gold/5 p-4">

                  <p className="text-xs text-muted-foreground">
                    Deposit Due Now (50%)
                  </p>

                  <p className="text-2xl font-bold text-studio-gold mt-2">
                    {formatPrice(deposit)}
                  </p>

                </div>

                <div className="flex justify-between gap-3 text-sm">

                  <span className="text-muted-foreground">
                    Remaining Balance
                  </span>

                  <span className="font-semibold text-white">
                    {formatPrice(balance)}
                  </span>

                </div>

              </CardContent>

            </Card>

          </div>

        </div>

      </div>

    </div>
  );
}
