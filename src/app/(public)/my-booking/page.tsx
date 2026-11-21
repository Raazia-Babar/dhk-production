"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Search, Calendar, Clock, MapPin, CheckCircle2, AlertCircle, Loader2, X } from "lucide-react";
import { lookupBookingAction } from "@/server/actions/booking";
import { rescheduleBookingAction } from "@/server/actions/reschedule";
import { cancelBookingAction } from "@/server/actions/cancellation";
import { motion, AnimatePresence } from "framer-motion";

const timeSlots = ["9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM", "6:00 PM", "7:00 PM", "8:00 PM"];

export default function MyBookingPage() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [bookingData, setBookingData] = useState<any>(null);
  
  const [refCode, setRefCode] = useState("");
  const [email, setEmail] = useState("");

  // Reschedule Modal State
  const [showReschedule, setShowReschedule] = useState(false);
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("10:00 AM");
  const [actionError, setActionError] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBookingData(null);

    startTransition(async () => {
      const res = await lookupBookingAction(refCode, email);
      if (res.success && res.data) {
        setBookingData(res.data);
      } else {
        setError(res.error || "Lookup failed.");
      }
    });
  };

  const handleCancel = () => {
    if (!confirm("Are you sure you want to cancel? Refunds are subject to the 48-hour policy.")) return;
    
    startTransition(async () => {
      const res = await cancelBookingAction(bookingData.booking.id);
      if (res.success) {
        alert("Booking cancelled successfully.");
        setBookingData(null); // Clear result to show form again
        setRefCode("");
        setEmail("");
      } else {
        alert(res.error || "Failed to cancel.");
      }
    });
  };

  const handleReschedule = () => {
    if (!newDate) {
      setActionError("Please select a new date.");
      return;
    }
    
    // Convert newDate string (YYYY-MM-DD) to ISO string
    const dateObj = new Date(newDate);
    // Add a default time (e.g., 12:00 PM) just for ISO string, actual time is newTime
    dateObj.setHours(12, 0, 0, 0); 

    startTransition(async () => {
      const res = await rescheduleBookingAction(bookingData.booking.id, dateObj.toISOString(), newTime);
      if (res.success) {
        alert("Booking rescheduled successfully!");
        setShowReschedule(false);
        setBookingData(null); // Clear result to show form again
        setRefCode("");
        setEmail("");
      } else {
        setActionError(res.error || "Failed to reschedule.");
      }
    });
  };

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="bg-studio-black min-h-screen py-20 overflow-hidden relative">
      
      {/* Reschedule Modal */}
      <AnimatePresence>
        {showReschedule && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="bg-studio-dark border border-border rounded-xl p-6 w-full max-w-sm shadow-2xl"
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-heading font-bold text-white">Reschedule</h3>
                <button onClick={() => setShowReschedule(false)} className="text-muted-foreground hover:text-white"><X size={20}/></button>
              </div>
              
              {actionError && <div className="mb-4 text-red-500 text-sm bg-red-500/10 p-2 rounded">{actionError}</div>}
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>New Date</Label>
                  <Input 
                    type="date" 
                    value={newDate} 
                    onChange={(e) => setNewDate(e.target.value)} 
                    className="bg-studio-black border-border text-white [color-scheme:dark]" 
                    min={new Date().toISOString().split("T")[0]} // Prevent past dates
                  />
                </div>
                <div className="space-y-2">
                  <Label>New Time</Label>
                  <select 
                    value={newTime} 
                    onChange={(e) => setNewTime(e.target.value)} 
                    className="w-full h-10 bg-studio-black border border-border rounded-md px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-studio-gold"
                  >
                    {timeSlots.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="flex gap-3 pt-2">
                  <Button variant="outline" className="flex-1" onClick={() => setShowReschedule(false)} disabled={isPending}>Cancel</Button>
                  <Button className="flex-1" onClick={handleReschedule} disabled={isPending}>
                    {isPending ? <Loader2 className="animate-spin" size={16} /> : "Confirm"}
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="container mx-auto px-4 max-w-3xl">
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <h1 className="font-heading text-3xl md:text-4xl font-bold text-white mb-4">Manage Your Booking</h1>
          <p className="text-muted-foreground">Enter your booking reference and email to view or manage your session.</p>
        </motion.div>

        <AnimatePresence mode="wait">
          {!bookingData ? (
            <motion.div
              key="search-form"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="bg-studio-dark border-border max-w-md mx-auto shadow-2xl shadow-black/50">
                <CardContent className="p-6 md:p-8">
                  {error && (
                    <motion.div 
                      initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                      className="mb-4 bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded text-sm flex items-center gap-2"
                    >
                      <AlertCircle size={16} /> {error}
                    </motion.div>
                  )}
                  <form onSubmit={handleSearch} className="space-y-4">
                    <div className="space-y-2">
                      <Label>Booking Reference</Label>
                      <Input 
                        placeholder="e.g. DHK-8F3A9B" 
                        value={refCode} 
                        onChange={e => setRefCode(e.target.value.toUpperCase())} 
                        required 
                        className="uppercase font-mono bg-studio-black border-border focus-visible:ring-studio-gold transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email Address</Label>
                      <Input 
                        type="email" 
                        placeholder="john@example.com" 
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        required 
                        className="bg-studio-black border-border focus-visible:ring-studio-gold transition-all"
                      />
                    </div>
                    <Button type="submit" className="w-full mt-4 transition-transform hover:scale-[1.02]" disabled={isPending}>
                      {isPending ? (
                        <><Loader2 size={16} className="mr-2 animate-spin" /> Searching...</>
                      ) : (
                        <><Search size={16} className="mr-2" /> Find Booking</>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </motion.div>
          ) : (
            <motion.div
              key="booking-result"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.4 }}
            >
              <Card className="bg-studio-dark border-border overflow-hidden shadow-2xl shadow-black/50">
                <div className={`border-b p-5 flex items-center justify-between ${
                  bookingData.booking.status === "confirmed" ? "bg-green-500/10 border-green-500/20" : 
                  bookingData.booking.status === "cancelled" ? "bg-red-500/10 border-red-500/20" :
                  "bg-yellow-500/10 border-yellow-500/20"
                }`}>
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className={
                      bookingData.booking.status === "confirmed" ? "text-green-500" : 
                      bookingData.booking.status === "cancelled" ? "text-red-500" : "text-yellow-500"
                    } />
                    <div>
                      <h3 className="font-semibold text-white capitalize">{bookingData.booking.status} Booking</h3>
                      <p className="text-xs text-muted-foreground">Ref: {bookingData.booking.referenceCode}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setBookingData(null)} className="hover:bg-black/20">Lookup Another</Button>
                </div>
                <CardContent className="p-6 md:p-8">
                  <div className="grid gap-8 md:grid-cols-2">
                    <div>
                      <h4 className="text-xs text-studio-gold uppercase tracking-wider mb-2">Session Details</h4>
                      <p className="text-xl font-heading font-semibold text-white mb-1">{bookingData.service.title}</p>
                      <p className="text-sm text-muted-foreground mb-6">Booked by {bookingData.customer.firstName} {bookingData.customer.lastName}</p>
                      
                      <div className="space-y-4 mt-4">
                        <div className="flex items-center gap-3 text-gray-200 text-sm">
                          <div className="bg-studio-black p-2 rounded-md"><Calendar size={16} className="text-studio-gold" /></div>
                          {formatDate(bookingData.booking.date)}
                        </div>
                        <div className="flex items-center gap-3 text-gray-200 text-sm">
                          <div className="bg-studio-black p-2 rounded-md"><Clock size={16} className="text-studio-gold" /></div>
                          {bookingData.booking.timeSlot}
                        </div>
                        <div className="flex items-center gap-3 text-gray-200 text-sm">
                          <div className="bg-studio-black p-2 rounded-md"><MapPin size={16} className="text-studio-gold" /></div>
                          DHK Productions Studio
                        </div>
                      </div>
                    </div>

                    <div className="bg-studio-black rounded-xl p-5 border border-border flex flex-col justify-between">
                      <div>
                        <h4 className="text-xs text-studio-gold uppercase tracking-wider mb-4">Payment Summary</h4>
                        <div className="space-y-3 text-sm">
                          <div className="flex justify-between text-gray-300">
                            <span>Total Price</span>
                            <span className="font-medium text-white">${bookingData.booking.totalPrice / 100}.00</span>
                          </div>
                          <div className="flex justify-between text-green-500">
                            <span>Deposit Paid</span>
                            <span className="font-medium">-${bookingData.booking.depositPaid / 100}.00</span>
                          </div>
                          <div className="border-t border-border pt-3 mt-3 flex justify-between font-bold text-white text-lg">
                            <span>Balance Due</span>
                            <span className="text-studio-gold">${(bookingData.booking.totalPrice - bookingData.booking.depositPaid) / 100}.00</span>
                          </div>
                        </div>
                      </div>

                      {bookingData.booking.status === "confirmed" && (
                        <div className="flex gap-2 mt-6 pt-4 border-t border-border">
                          <Button variant="outline" size="sm" className="flex-1 border-red-500/50 text-red-400 hover:bg-red-500/10" onClick={handleCancel} disabled={isPending}>
                            Cancel
                          </Button>
                          <Button variant="outline" size="sm" className="flex-1 border-studio-gold text-studio-gold hover:bg-studio-gold hover:text-studio-black" onClick={() => setShowReschedule(true)}>
                            Reschedule
                          </Button>
                        </div>
                      )}

                      {bookingData.booking.status === "pending" && (
                        <motion.div 
                          initial={{ opacity: 0 }} animate={{ opacity: 1 }} 
                          className="mt-5 p-3 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 text-xs rounded-lg text-center font-medium"
                        >
                          Please pay the deposit to confirm your slot.
                        </motion.div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}