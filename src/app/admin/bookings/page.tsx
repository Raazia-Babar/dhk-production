"use client";

import { useEffect, useState, useTransition } from "react";
import { DashboardLayout } from "@/components/shared/dashboard-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getBookingsAction, updateBookingStatusAction } from "@/server/actions/admin";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { motion } from "framer-motion";

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  const loadBookings = async () => {
    const data = await getBookingsAction();
    setBookings(data);
    setLoading(false);
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const handleStatusUpdate = (bookingId: string, newStatus: any) => {
    startTransition(async () => {
      await updateBookingStatusAction(bookingId, newStatus);
      await loadBookings();
    });
  };

  const getStatusBadge = (status: string) => {
    const styles: any = {
      confirmed: "bg-green-500/10 text-green-500 border border-green-500/20",
      pending: "bg-yellow-500/10 text-yellow-500 border border-yellow-500/20",
      cancelled: "bg-red-500/10 text-red-500 border border-red-500/20",
      completed: "bg-blue-500/10 text-blue-500 border border-blue-500/20",
    };
    return (
      <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full ${styles[status]}`}>
        {status}
      </span>
    );
  };

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">All Bookings</h1>
          <p className="text-muted-foreground mt-1 text-sm">Manage all customer bookings.</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="animate-spin text-studio-gold" size={32} /></div>
        ) : (
          <>
            {/* Desktop Table View */}
            <Card className="bg-studio-dark border-border hidden md:block">
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border text-muted-foreground bg-studio-black/50">
                    <tr>
                      <th className="text-left p-4 font-medium">Reference</th>
                      <th className="text-left p-4 font-medium">Customer</th>
                      <th className="text-left p-4 font-medium">Service</th>
                      <th className="text-left p-4 font-medium">Date & Time</th>
                      <th className="text-left p-4 font-medium">Total</th>
                      <th className="text-left p-4 font-medium">Status</th>
                      <th className="text-left p-4 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map(({ booking, customer, service }, i) => (
                      <motion.tr 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        key={booking.id} 
                        className="border-b border-border last:border-0 hover:bg-studio-black/30 transition-colors"
                      >
                        <td className="p-4 font-mono text-studio-gold text-xs">{booking.referenceCode}</td>
                        <td className="p-4">
                          <div className="text-white">{customer.firstName} {customer.lastName}</div>
                          <div className="text-xs text-muted-foreground">{customer.email}</div>
                        </td>
                        <td className="p-4 text-white">{service.title}</td>
                        <td className="p-4 text-gray-300">
                          {new Date(booking.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          <div className="text-xs text-muted-foreground">{booking.timeSlot}</div>
                        </td>
                        <td className="p-4 text-white font-medium">
                          ${(booking.totalPrice / 100).toFixed(2)}
                          {booking.depositPaid > 0 && (
                            <div className="text-xs text-green-500">Dep: ${(booking.depositPaid / 100).toFixed(2)}</div>
                          )}
                        </td>
                        <td className="p-4">{getStatusBadge(booking.status)}</td>
                        <td className="p-4">
                          <div className="flex gap-2">
                            {booking.status === "pending" && (
                              <Button size="sm" variant="outline" onClick={() => handleStatusUpdate(booking.id, "confirmed")} disabled={isPending}>
                                <CheckCircle2 size={14} className="text-green-500" />
                              </Button>
                            )}
                            {booking.status === "confirmed" && (
                              <Button size="sm" variant="outline" onClick={() => handleStatusUpdate(booking.id, "completed")} disabled={isPending}>
                                Complete
                              </Button>
                            )}
                            {booking.status !== "cancelled" && (
                              <Button size="sm" variant="outline" onClick={() => handleStatusUpdate(booking.id, "cancelled")} disabled={isPending}>
                                <XCircle size={14} className="text-red-500" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                    {bookings.length === 0 && (
                      <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No bookings yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            {/* Mobile Card View */}
            <div className="grid gap-4 md:hidden">
              {bookings.map(({ booking, customer, service }, i) => (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  key={booking.id}
                >
                  <Card className="bg-studio-dark border-border">
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-3">
                        <span className="font-mono text-studio-gold text-xs">{booking.referenceCode}</span>
                        {getStatusBadge(booking.status)}
                      </div>
                      <div className="text-white font-medium">{service.title}</div>
                      <div className="text-sm text-muted-foreground mb-3">{customer.firstName} {customer.lastName} • {booking.timeSlot}</div>
                      
                      <div className="flex justify-between items-end mt-4 pt-3 border-t border-border">
                        <div>
                          <div className="text-xs text-muted-foreground">Total</div>
                          <div className="text-white font-medium">${(booking.totalPrice / 100).toFixed(2)}</div>
                        </div>
                        <div className="flex gap-2">
                          {booking.status === "pending" && (
                            <Button size="sm" variant="outline" onClick={() => handleStatusUpdate(booking.id, "confirmed")} disabled={isPending}>
                              <CheckCircle2 size={14} className="text-green-500" />
                            </Button>
                          )}
                          {booking.status === "confirmed" && (
                            <Button size="sm" variant="outline" onClick={() => handleStatusUpdate(booking.id, "completed")} disabled={isPending}>
                              Complete
                            </Button>
                          )}
                          {booking.status !== "cancelled" && (
                            <Button size="sm" variant="outline" onClick={() => handleStatusUpdate(booking.id, "cancelled")} disabled={isPending}>
                              <XCircle size={14} className="text-red-500" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}