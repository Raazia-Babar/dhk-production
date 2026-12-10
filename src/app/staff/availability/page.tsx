"use client";

import TimeOffManager from "@/components/staff/time-off-manager";
import { useState, useEffect, useTransition } from "react";
import { DashboardLayout } from "@/components/shared/dashboard-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Save } from "lucide-react";
import { getStaffAvailabilityAction, saveAvailabilityAction } from "@/server/actions/availability";
import { getCurrentUserAction } from "@/server/actions/session";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function StaffAvailabilityPage() {
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();
  const [staffId, setStaffId] = useState<string>("");
  
  const [schedule, setSchedule] = useState<any>({
    0: { isAvailable: false, startTime: "09:00", endTime: "17:00" },
    1: { isAvailable: true, startTime: "09:00", endTime: "17:00" },
    2: { isAvailable: true, startTime: "09:00", endTime: "17:00" },
    3: { isAvailable: true, startTime: "09:00", endTime: "17:00" },
    4: { isAvailable: true, startTime: "09:00", endTime: "17:00" },
    5: { isAvailable: true, startTime: "09:00", endTime: "17:00" },
    6: { isAvailable: false, startTime: "09:00", endTime: "17:00" },
  });

  useEffect(() => {
    const init = async () => {
      // 1. Get current user
      const user = await getCurrentUserAction();
      if (!user) return;
      setStaffId(user.id);

      // 2. Fetch existing availability
      const existing = await getStaffAvailabilityAction(user.id);
      
      if (existing.length > 0) {
        const newSchedule = { ...schedule };
        existing.forEach(row => {
          newSchedule[row.dayOfWeek] = {
            isAvailable: row.isAvailable,
            startTime: row.startTime,
            endTime: row.endTime,
          };
        });
        setSchedule(newSchedule);
      }
      setLoading(false);
    };
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggle = (day: number) => {
    setSchedule((prev: any) => ({
      ...prev,
      [day]: { ...prev[day], isAvailable: !prev[day].isAvailable }
    }));
  };

  const handleTimeChange = (day: number, field: "startTime" | "endTime", value: string) => {
    setSchedule((prev: any) => ({
      ...prev,
      [day]: { ...prev[day], [field]: value }
    }));
  };

  const handleSave = () => {
    if (!staffId) return;
    startTransition(async () => {
      for (let i = 0; i < 7; i++) {
        await saveAvailabilityAction(
          staffId, 
          i, 
          schedule[i].startTime, 
          schedule[i].endTime, 
          schedule[i].isAvailable
        );
      }
      alert("Availability saved successfully!");
    });
  };

  if (loading) return <DashboardLayout role="staff"><div className="flex justify-center py-20"><Loader2 className="animate-spin text-studio-gold" /></div></DashboardLayout>;

  return (
    <DashboardLayout role="staff">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">My Availability</h1>
            <p className="text-muted-foreground mt-1 text-sm">Set your weekly working hours.</p>
          </div>
          <Button onClick={handleSave} disabled={isPending} className="w-full md:w-auto">
            {isPending ? <Loader2 className="animate-spin mr-2" size={16} /> : <Save size={16} className="mr-2" />}
            Save Changes
          </Button>
        </div>

        <div className="space-y-4">
          {DAYS.map((day, index) => (
            <Card key={day} className="bg-studio-dark border-border">
              <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3 w-full md:w-1/3">
                  <input 
                    type="checkbox" 
                    checked={schedule[index].isAvailable}
                    onChange={() => handleToggle(index)}
                    className="w-5 h-5 accent-studio-gold cursor-pointer"
                  />
                  <span className={`font-medium ${schedule[index].isAvailable ? "text-white" : "text-muted-foreground"}`}>
                    {day}
                  </span>
                </div>
                
                <div className={`flex items-center gap-3 w-full md:w-2/3 ${!schedule[index].isAvailable ? "opacity-40 pointer-events-none" : ""}`}>
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs text-muted-foreground">Start</Label>
                    <Input 
                      type="time" 
                      value={schedule[index].startTime} 
                      onChange={(e) => handleTimeChange(index, "startTime", e.target.value)}
                      className="bg-studio-black border-border" 
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs text-muted-foreground">End</Label>
                    <Input 
                      type="time" 
                      value={schedule[index].endTime} 
                      onChange={(e) => handleTimeChange(index, "endTime", e.target.value)}
                      className="bg-studio-black border-border" 
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <TimeOffManager />
      </div>
    </DashboardLayout>
  );
}