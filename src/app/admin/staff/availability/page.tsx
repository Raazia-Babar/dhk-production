"use client";

import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/shared/dashboard-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, User, ChevronDown, ChevronUp, Clock } from "lucide-react";
import { getStaffWithAvailabilityAction } from "@/server/actions/staff";
import { motion, AnimatePresence } from "framer-motion";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function AdminStaffAvailabilityPage() {
  const [staff, setStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedStaff, setExpandedStaff] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const data = await getStaffWithAvailabilityAction();
      setStaff(data);
      setLoading(false);
    };
    load();
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedStaff(prev => prev === id ? null : id);
  };

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">Staff Availability</h1>
          <p className="text-muted-foreground mt-1 text-sm">Check when each engineer/producer is available to work.</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="animate-spin text-studio-gold" size={32} /></div>
        ) : (
          <div className="grid gap-4">
            {staff.map(s => {
              const isExpanded = expandedStaff === s.id;
              return (
                <Card key={s.id} className="bg-studio-dark border-border overflow-hidden transition-all duration-300">
                  <div 
                    onClick={() => toggleExpand(s.id)}
                    className="p-4 flex items-center justify-between cursor-pointer hover:bg-studio-black/30"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-studio-panel flex items-center justify-center shrink-0">
                        <User className="text-studio-gold" size={18} />
                      </div>
                      <div>
                        <p className="text-white font-medium">{s.firstName} {s.lastName}</p>
                        <p className="text-xs text-muted-foreground">{s.email}</p>
                      </div>
                    </div>
                    <div className="text-muted-foreground">
                      {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                    </div>
                  </div>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="border-t border-border bg-studio-black/50"
                      >
                        <div className="p-4 grid gap-2">
                          {s.availability.length === 0 ? (
                            <p className="text-muted-foreground text-sm italic">This staff member hasn't set their availability yet.</p>
                          ) : (
                            DAYS.map((day, idx) => {
                              const dayData = s.availability.find((a: any) => a.dayOfWeek === idx);
                              return (
                                <div key={day} className="flex justify-between items-center py-2 border-b border-border/50 last:border-0 text-sm">
                                  <span className={dayData?.isAvailable ? "text-white" : "text-muted-foreground"}>
                                    {day}
                                  </span>
                                  {dayData?.isAvailable ? (
                                    <span className="text-studio-gold flex items-center gap-1.5 font-medium">
                                      <Clock size={14} /> {dayData.startTime} - {dayData.endTime}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground/50 italic">Off</span>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}