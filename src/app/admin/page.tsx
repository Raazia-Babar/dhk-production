"use client";

import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/shared/dashboard-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, Users, CalendarCheck, TrendingUp, Loader2 } from "lucide-react";
import { getReportsDataAction } from "@/server/actions/reports";
import { motion } from "framer-motion";
import { 
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid 
} from "recharts";

export default function AdminDashboard() {
  const [data, setData] = useState<Awaited<ReturnType<typeof getReportsDataAction>> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try { setData(await getReportsDataAction()); } catch { setData(null); } finally { setLoading(false); }
    };
    load();
  }, []);

  if (loading) {
    return <DashboardLayout role="admin"><div className="flex justify-center py-20"><Loader2 className="animate-spin text-studio-gold" size={32} /></div></DashboardLayout>;
  }

  if (!data) return <DashboardLayout role="admin"><p role="alert" className="text-red-400">Unable to load reports. Refresh to retry.</p></DashboardLayout>;

  const { stats, bookings } = data;

  const chartData = data.chartData;

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">Dashboard Overview</h1>
          <p className="text-muted-foreground mt-1 text-sm">Welcome back. Here is what's happening today.</p>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            { title: "Total Bookings", val: stats.totalBookings.toString(), sub: "All time", icon: CalendarCheck },
            { title: "Net Recorded Deposits", val: `$${(stats.totalRevenue / 100).toFixed(0)}`, sub: "Excludes refunded records", icon: DollarSign },
            { title: "Confirmed", val: stats.confirmedBookings.toString(), sub: "Confirmed only", icon: TrendingUp },
            { title: "Unique Customers", val: new Set(bookings.map((b) => b.customer.id)).size.toString(), sub: "Unique clients", icon: Users },
          ].map((stat, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
            >
              <Card className="bg-studio-dark border-border">
                <CardContent className="p-6 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground font-medium">{stat.title}</p>
                    <h3 className="text-2xl font-bold text-white mt-1">{stat.val}</h3>
                    <p className="text-xs text-green-500 mt-1">{stat.sub}</p>
                  </div>
                  <div className="h-10 w-10 rounded-full bg-studio-panel flex items-center justify-center text-studio-gold">
                    <stat.icon size={20} />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
          {/* Recharts Line Chart */}
          <Card className="bg-studio-dark border-border lg:col-span-4">
            <CardHeader>
              <CardTitle className="text-white">Retained Deposits by Payment Record Month</CardTitle>
            </CardHeader>
            <CardContent className="h-[320px] w-full pt-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2A2A35" vertical={false} />
                  <XAxis 
                    dataKey="name" 
                    stroke="#9A9AAB" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                    dy={10}
                  />
                  <YAxis 
                    stroke="#9A9AAB" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                    tickFormatter={(value) => `$${value}`} 
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1C1C25', borderColor: '#2A2A35', borderRadius: '8px', color: '#fff' }}
                    itemStyle={{ color: '#D4AF37', fontWeight: 'bold' }}
                    cursor={{ stroke: '#D4AF37', strokeWidth: 1, strokeDasharray: '5 5' }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="revenue" 
                    stroke="#D4AF37" 
                    strokeWidth={3} 
                    dot={{ r: 4, fill: '#0B0B0F', stroke: '#D4AF37', strokeWidth: 2 }} 
                    activeDot={{ r: 6, fill: '#D4AF37', stroke: '#fff' }} 
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Recent Bookings List */}
          <Card className="bg-studio-dark border-border lg:col-span-3">
            <CardHeader>
              <CardTitle className="text-white">Recent Bookings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {bookings.slice(0, 5).map((b, i: number) => (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + (i * 0.1) }}
                  key={b.booking.id} 
                  className="flex items-center gap-4"
                >
                  <div className="h-10 w-10 rounded-full bg-studio-panel flex items-center justify-center text-studio-gold shrink-0">
                    <Users size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{b.customer.firstName} {b.customer.lastName}</p>
                    <p className="text-xs text-muted-foreground truncate">{b.service.title}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-medium text-white">{new Date(b.booking.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}</p>
                    <span className={`text-[10px] uppercase tracking-wider font-bold px-2 py-1 rounded-full ${
                      b.booking.status === "confirmed" ? "bg-green-500/10 text-green-500" : "bg-yellow-500/10 text-yellow-500"
                    }`}>
                      {b.booking.status}
                    </span>
                  </div>
                </motion.div>
              ))}
              {bookings.length === 0 && <p className="text-sm text-muted-foreground">No bookings yet.</p>}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}