"use client";

import { useState, useEffect, useTransition } from "react";
import { ProgressBar } from "@/components/booking/progress-bar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Check, Calendar as CalendarIcon, Clock, CreditCard, Loader2, Tag, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { createBookingAction } from "@/server/actions/booking";
import { validatePromoAction } from "@/server/actions/promo"; // 👈 NEW
import { motion, AnimatePresence } from "framer-motion";

const STEPS = ["Service", "Date & Time", "Add-ons", "Payment"];
const timeSlots = ["9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM", "6:00 PM", "7:00 PM", "8:00 PM"];

type Service = { id: string; title: string; price: number; imageUrl: string | null };
type AddOn = { id: string; title: string; price: number };

export default function BookingClient({ dbServices, dbAddOns }: { dbServices: Service[], dbAddOns: AddOn[] }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [selectedService, setSelectedService] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<number | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  // Promo code state
  const [promoCode, setPromoCode] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discount: number } | null>(null);
  const [promoError, setPromoError] = useState("");
  const [isCheckingPromo, setIsCheckingPromo] = useState(false);

  const [calendarData, setCalendarData] = useState<{ days: (number | null)[], monthName: string, rawDate: Date | null }>({ days: [], monthName: "", rawDate: null });

  useEffect(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(i);

    setCalendarData({
      days,
      monthName: today.toLocaleString('default', { month: 'long', year: 'numeric' }),
      rawDate: today,
    });
  }, []);

  const service = dbServices.find(s => s.id === selectedService);
  const basePrice = service?.price || 0;
  const addOnsPrice = selectedAddOns.reduce((total, id) => total + (dbAddOns.find(a => a.id === id)?.price || 0), 0);

  // Calculate discount
  const discountAmount = appliedPromo ? ((basePrice + addOnsPrice) * (appliedPromo.discount / 100)) : 0;
  const discountedSubtotal = (basePrice + addOnsPrice - discountAmount) / 100;

  // Deposit calculation based on discounted total
  const deposit = Math.round(discountedSubtotal * 0.5);
  const balance = discountedSubtotal - deposit;

  const toggleAddOn = (id: string) => {
    setSelectedAddOns(prev => prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id]);
  };

  const handleNext = () => { if (currentStep < 4) setCurrentStep(prev => prev + 1); };
  const handleBack = () => { if (currentStep > 1) setCurrentStep(prev => prev - 1); };

  const handleApplyPromo = async () => {
    if (!promoCode) return;
    setIsCheckingPromo(true);
    setPromoError("");
    const res = await validatePromoAction(promoCode);
    if (res.success && res.discount) {
      setAppliedPromo({ code: promoCode, discount: res.discount });
      setPromoCode(""); // clear input after success
    } else {
      setPromoError(res.error || "Invalid code");
    }
    setIsCheckingPromo(false);
  };

  const removePromo = () => {
    setAppliedPromo(null);
    setPromoCode("");
  };

  const handleSubmit = () => {
    setError(null);
    if (!selectedService || !selectedDate || !selectedTime) return;

    const bookingDate = new Date(calendarData.rawDate!.getFullYear(), calendarData.rawDate!.getMonth(), selectedDate);

    startTransition(async () => {
      const result = await createBookingAction({
        serviceId: selectedService,
        date: bookingDate.toISOString(),
        timeSlot: selectedTime,
        firstName,
        lastName,
        email,
        phone,
        addOnIds: selectedAddOns,
        promoCode: appliedPromo?.code // Pass promo code to backend
      });

      if (result.success && result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
      } else {
        setError(result.error || "Something went wrong.");
      }
    });
  };

  if (!calendarData.monthName) {
    return <div className="min-h-screen bg-studio-black flex items-center justify-center text-white"><Loader2 className="animate-spin" /></div>;
  }

  const variants = {
    initial: { opacity: 0, x: 20 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -20 }
  };

  return (
    <div className="bg-studio-black min-h-screen py-6 md:py-10 overflow-hidden">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="mb-6 md:mb-8">
          <h1 className="font-heading text-2xl md:text-3xl font-bold text-white mb-2">Book Your Session</h1>
        </div>

        <ProgressBar currentStep={currentStep} steps={STEPS} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8 mt-6 md:mt-8">

          {/* Main Content */}
          <div className="lg:col-span-2 min-h-[400px]">
            <AnimatePresence mode="wait">
              {currentStep === 1 && (
                <motion.div key="step1" variants={variants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.3 }} className="space-y-4">
                  <h2 className="font-heading text-xl text-white mb-4">Select Service</h2>
                  <div className="grid gap-4">
                    {dbServices.map((s) => (
                      <div
                        key={s.id}
                        onClick={() => setSelectedService(s.id)}
                        className={cn(
                          "cursor-pointer rounded-lg border p-4 flex items-center gap-4 transition-all duration-200",
                          selectedService === s.id ? "border-studio-gold bg-studio-dark shadow-[0_0_15px_rgba(212,175,55,0.2)]" : "border-border bg-studio-black hover:border-gray-500"
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={s.imageUrl || ""} alt={s.title} className="w-16 h-16 md:w-20 md:h-20 rounded object-cover" />
                        <div className="flex-1">
                          <h3 className="font-heading font-semibold text-white">{s.title}</h3>
                          <p className="text-sm text-muted-foreground">${s.price / 100}/hr</p>
                        </div>
                        <div className={cn(
                          "h-6 w-6 rounded-full border flex items-center justify-center transition-colors shrink-0",
                          selectedService === s.id ? "border-studio-gold bg-studio-gold" : "border-muted-foreground"
                        )}>
                          {selectedService === s.id && <Check size={14} className="text-studio-black" />}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {currentStep === 2 && (
                <motion.div key="step2" variants={variants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.3 }} className="space-y-6">
                  <h2 className="font-heading text-xl text-white">Select Date & Time</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card className="bg-studio-dark border-border">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="font-semibold text-white flex items-center gap-2">
                            <CalendarIcon size={18} className="text-studio-gold" /> {calendarData.monthName}
                          </h3>
                        </div>
                        <div className="grid grid-cols-7 gap-1 text-center mb-2 text-xs text-muted-foreground">
                          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => <div key={d}>{d}</div>)}
                        </div>
                        <div className="grid grid-cols-7 gap-1 text-sm">
                          {calendarData.days.map((day, i) => (
                            <div key={i} className="aspect-square flex items-center justify-center">
                              {day && (
                                <button
                                  onClick={() => setSelectedDate(day)}
                                  className={cn(
                                    "h-9 w-9 md:h-10 md:w-10 rounded-full flex items-center justify-center transition-all duration-200",
                                    selectedDate === day ? "bg-studio-gold text-studio-black font-bold scale-110 shadow-lg shadow-studio-gold/30" : "text-gray-300 hover:bg-studio-panel"
                                  )}
                                >
                                  {day}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                    <div>
                      <h3 className="font-semibold text-white mb-3 flex items-center gap-2">
                        <Clock size={18} className="text-studio-gold" /> Available Times
                      </h3>
                      <div className="grid grid-cols-3 gap-2">
                        {timeSlots.map(time => (
                          <button
                            key={time}
                            onClick={() => setSelectedTime(time)}
                            className={cn(
                              "py-3 text-xs rounded border transition-all duration-200",
                              selectedTime === time ? "bg-studio-gold text-studio-black border-studio-gold font-bold shadow-md shadow-studio-gold/20" : "bg-studio-dark text-gray-300 border-border hover:border-studio-gold"
                            )}
                          >
                            {time}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {currentStep === 3 && (
                <motion.div key="step3" variants={variants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.3 }} className="space-y-4">
                  <h2 className="font-heading text-xl text-white mb-4">Select Additional Services</h2>
                  <div className="grid gap-4">
                    {dbAddOns.map((addon) => (
                      <div
                        key={addon.id}
                        onClick={() => toggleAddOn(addon.id)}
                        className={cn(
                          "cursor-pointer rounded-lg border p-4 flex items-center justify-between transition-all duration-200",
                          selectedAddOns.includes(addon.id) ? "border-studio-gold bg-studio-dark shadow-[0_0_15px_rgba(212,175,55,0.2)]" : "border-border bg-studio-black hover:border-gray-500"
                        )}
                      >
                        <div>
                          <h3 className="font-heading font-semibold text-white">{addon.title}</h3>
                          <p className="text-sm text-studio-gold">+${addon.price / 100}</p>
                        </div>
                        <div className={cn(
                          "h-6 w-6 rounded border flex items-center justify-center transition-colors",
                          selectedAddOns.includes(addon.id) ? "border-studio-gold bg-studio-gold" : "border-muted-foreground"
                        )}>
                          {selectedAddOns.includes(addon.id) && <Check size={14} className="text-studio-black" />}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {currentStep === 4 && (
                <motion.div key="step4" variants={variants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.3 }} className="space-y-6">
                  <h2 className="font-heading text-xl text-white mb-4">Customer Details & Payment</h2>
                  {error && <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded text-sm">{error}</div>}
                  <Card className="bg-studio-dark border-border">
                    <CardContent className="p-6 space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>First Name</Label>
                          <Input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="John" className="bg-studio-black border-border focus-visible:ring-studio-gold transition-shadow" />
                        </div>
                        <div className="space-y-2">
                          <Label>Last Name</Label>
                          <Input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Doe" className="bg-studio-black border-border focus-visible:ring-studio-gold transition-shadow" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Email</Label>
                        <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="john@example.com" className="bg-studio-black border-border focus-visible:ring-studio-gold transition-shadow" />
                      </div>
                      <div className="space-y-2">
                        <Label>Phone</Label>
                        <Input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="(555) 123-4567" className="bg-studio-black border-border focus-visible:ring-studio-gold transition-shadow" />
                      </div>
                    </CardContent>
                  </Card>
                  <div className="p-4 border border-border rounded-lg bg-studio-panel flex items-center gap-4">
                    <CreditCard className="text-studio-gold" />
                    <div>
                      <h4 className="font-semibold text-white">Secure Deposit</h4>
                      <p className="text-xs text-muted-foreground">Payment processing is handled securely via Stripe.</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-col-reverse sm:flex-row justify-between gap-4 mt-8 pt-6 border-t border-border">
              <Button
                variant="outline"
                onClick={handleBack}
                disabled={currentStep === 1 || isPending}
                className="w-full sm:w-auto"
              >
                Back
              </Button>

              {currentStep < 4 ? (
                <Button
                  onClick={handleNext}
                  disabled={(currentStep === 1 && !selectedService) || (currentStep === 2 && (!selectedDate || !selectedTime))}
                  className="w-full sm:w-auto"
                >
                  Next Step
                </Button>
              ) : (
                <Button
                  onClick={handleSubmit}
                  disabled={isPending || !firstName || !email}
                  className="w-full sm:w-auto"
                >
                  {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing...</> : "Pay & Confirm"}
                </Button>
              )}
            </div>
          </div>

          {/* Sidebar Summary with Promo Code */}
          <div className="lg:col-span-1">
            <Card className="bg-studio-dark border-border sticky top-24 shadow-xl shadow-black/50">
              <CardContent className="p-6">
                <h3 className="font-heading text-lg font-semibold text-white mb-4">Booking Summary</h3>
                {!selectedService ? (
                  <p className="text-sm text-muted-foreground">Select a service to see details.</p>
                ) : (
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between text-gray-300">
                      <span>Service</span>
                      <span className="font-medium text-white text-right ml-4">{service?.title}</span>
                    </div>
                    {selectedDate && selectedTime && (
                      <div className="flex justify-between text-gray-300">
                        <span>Date & Time</span>
                        <span className="font-medium text-white text-right ml-4">
                          {calendarData.monthName.split(' ')[0]} {selectedDate} at {selectedTime}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-gray-300">
                      <span>Base Rate</span>
                      <span className="font-medium text-white">${basePrice / 100}.00</span>
                    </div>
                    {selectedAddOns.length > 0 && (
                      <div className="border-t border-border pt-3">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider mb-2 block">Add-ons</span>
                        {selectedAddOns.map(id => {
                          const addon = dbAddOns.find(a => a.id === id);
                          return (
                            <div key={id} className="flex justify-between text-gray-300 mb-1">
                              <span className="text-xs">{addon?.title}</span>
                              <span className="font-medium text-white">+${(addon?.price || 0) / 100}.00</span>
                            </div>
                          )
                        })}
                      </div>
                    )}

                    {/* Promo Code Section */}
                    <div className="border-t border-border pt-4 mt-4">
                      {!appliedPromo ? (
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <Input
                              placeholder="Promo Code"
                              value={promoCode}
                              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                              className="bg-studio-black border-border h-8 text-xs uppercase"
                            />
                            <Button
                              size="sm"
                              variant="default"
                              onClick={handleApplyPromo}
                              disabled={isCheckingPromo || !promoCode}
                              className="h-8 bg-studio-gold text-studio-black hover:bg-studio-goldHover"
                            >
                              {isCheckingPromo ? <Loader2 size={12} className="animate-spin" /> : "Apply"}
                            </Button>
                          </div>
                          {promoError && <p className="text-red-500 text-xs">{promoError}</p>}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between bg-green-500/10 border border-green-500/20 px-3 py-2 rounded-md">
                          <span className="text-xs font-semibold text-green-500 flex items-center gap-1">
                            <Tag size={12} /> {appliedPromo.code} ({appliedPromo.discount}% OFF)
                          </span>
                          <button onClick={removePromo} className="text-green-500 hover:text-green-400">
                            <X size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="border-t border-border pt-4 mt-2">
                      <div className="flex justify-between font-bold text-white mb-2">
                        <span>Subtotal</span>
                        <span>${(basePrice + addOnsPrice) / 100}.00</span>
                      </div>
                      {appliedPromo && (
                        <div className="flex justify-between text-green-500 mb-2 text-sm">
                          <span>Discount</span>
                          <span>-${(discountAmount / 100).toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-studio-gold font-bold text-lg pt-2 border-t border-border">
                        <span>Deposit Due</span>
                        <span>${deposit}.00</span>
                      </div>
                      <p className="text-xs text-muted-foreground text-right mt-1">Balance of ${balance}.00 due at studio</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}