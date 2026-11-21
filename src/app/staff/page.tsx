"use client";

import { DashboardLayout } from "@/components/shared/dashboard-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Clock, Calendar as CalendarIcon } from "lucide-react";

export default function StaffDashboard() {
  return (
    <DashboardLayout role="staff">
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-3xl font-bold text-white">Welcome, Alex</h1>
          <p className="text-muted-foreground mt-1">Here is your schedule for today.</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Today's Schedule */}
          <Card className="bg-studio-dark border-border">
            <CardContent className="p-6">
              <h3 className="font-heading text-lg text-white mb-4 flex items-center gap-2">
                <CalendarIcon size={18} className="text-studio-gold"/> Today's Bookings
              </h3>
              
              <div className="space-y-4">
                {[
                  { time: "10:00 AM", client: "Sarah Jenkins", service: "Podcast Recording" },
                  { time: "1:00 PM", client: "Marcus Doe", service: "Music Recording" },
                  { time: "4:00 PM", client: "Emma Watson", service: "Audio Production" },
                ].map((booking, i) => (
                  <div key={i} className="flex gap-4 p-4 rounded-lg bg-studio-panel border border-border">
                    <div className="w-16 text-center border-r border-border pr-4">
                      <p className="text-studio-gold font-bold text-sm">{booking.time}</p>
                    </div>
                    <div>
                      <p className="text-white font-medium">{booking.client}</p>
                      <p className="text-xs text-muted-foreground">{booking.service}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Availability Quick View */}
          <Card className="bg-studio-dark border-border">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-heading text-lg text-white flex items-center gap-2">
                  <Clock size={18} className="text-studio-gold"/> Weekly Availability
                </h3>
                <Button variant="outline" size="sm">Edit</Button>
              </div>
              
              <div className="space-y-2">
                {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map((day) => (
                  <div key={day} className="flex justify-between items-center py-2 border-b border-border last:border-0">
                    <span className="text-sm text-gray-300">{day}</span>
                    <span className="text-sm font-medium text-white">9:00 AM - 6:00 PM</span>
                  </div>
                ))}
                <div className="flex justify-between items-center py-2 text-muted-foreground">
                  <span className="text-sm">Weekend</span>
                  <span className="text-sm font-medium">Off</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}