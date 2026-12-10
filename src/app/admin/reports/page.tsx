"use client";

import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/shared/dashboard-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Download, DollarSign, CalendarCheck, TrendingUp } from "lucide-react";
import { getReportsDataAction } from "@/server/actions/reports";

export default function AdminReportsPage() {
  const [data, setData] = useState<Awaited<ReturnType<typeof getReportsDataAction>> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try { setData(await getReportsDataAction()); } catch { setData(null); } finally { setLoading(false); }
    };
    load();
  }, []);

  const exportCSV = () => {
    if (!data?.bookings) return;
    
    const headers = ["Reference", "Customer", "Service", "Date", "Status", "Total Price", "Net Recorded Deposit", "Refunded", "Outstanding", "Quoted Studio Share", "Quoted Engineer Share", "Quoted Add-ons", "Original Engineer ID", "Current Engineer ID"];
    const rows = data.bookings.map((b) => [
      b.booking.referenceCode,
      `${b.customer.firstName} ${b.customer.lastName}`,
      b.service.title,
      new Date(b.booking.date).toLocaleDateString("en-US", {timeZone:"UTC"}),
      b.booking.status,
      (b.booking.totalPrice / 100).toFixed(2),
      (b.netPaid / 100).toFixed(2), (b.refunded / 100).toFixed(2), (b.outstanding / 100).toFixed(2),
      ...[b.booking.studioShare,b.booking.engineerShare,b.booking.addOnShare].map(v=>v===null?"":(v/100).toFixed(2)),
      b.booking.pricingEngineerId??"", b.booking.engineerId??""
    ]);

    const escapeCell = (value: string) => { const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value; return '"' + safe.replace(/"/g, '""') + '"'; };
    const csvContent = [headers, ...rows].map(e => e.map(escapeCell).join(",")).join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `dhk-report-${new Date().toISOString().split("T")[0]}.csv`);
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (loading) return <DashboardLayout role="admin"><div className="flex justify-center py-20"><Loader2 className="animate-spin text-studio-gold" size={32} /></div></DashboardLayout>;

  if (!data) return <DashboardLayout role="admin"><p role="alert" className="text-red-400">Unable to load reports. Refresh to retry.</p></DashboardLayout>;

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">Reports & Analytics</h1>
            <p className="text-muted-foreground mt-1 text-sm">View revenue and export booking data.</p>
          </div>
          <Button onClick={exportCSV} className="w-full md:w-auto">
            <Download size={16} className="mr-2" /> Export CSV
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-studio-dark border-border">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Net Recorded Deposits</p>
                  <h3 className="text-2xl font-bold text-white mt-1">${(data.stats.totalRevenue / 100).toFixed(2)}</h3>
                </div>
                <div className="bg-studio-panel p-3 rounded-full text-studio-gold"><DollarSign /></div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-studio-dark border-border">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Bookings</p>
                  <h3 className="text-2xl font-bold text-white mt-1">{data.stats.totalBookings}</h3>
                </div>
                <div className="bg-studio-panel p-3 rounded-full text-studio-gold"><CalendarCheck /></div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-studio-dark border-border">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Confirmed Bookings</p>
                  <h3 className="text-2xl font-bold text-white mt-1">{data.stats.confirmedBookings}</h3>
                </div>
                <div className="bg-studio-panel p-3 rounded-full text-studio-gold"><TrendingUp /></div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="bg-studio-dark border-border">
          <CardHeader><CardTitle>Quoted revenue allocation</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">Confirmed and completed bookings only. These are contracted amounts after proportional discounts, not collected cash or staff payouts.</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[["Studio share",data.split.studio],["Engineer share",data.split.engineer],["Add-ons",data.split.addons]].map(([label,value])=><div key={label} className="rounded border p-4"><p className="text-muted-foreground">{label}</p><p className="text-xl font-bold text-studio-gold">${(Number(value)/100).toFixed(2)}</p></div>)}
            </div>
            <p className="text-sm">Historical or unallocated bookings: {data.split.unallocated}. Reassigned bookings requiring allocation review: {data.split.reassigned}.</p>
          </CardContent>
        </Card>
        {/* Recent Bookings Table */}
        <Card className="bg-studio-dark border-border">
          <CardHeader><CardTitle className="text-white text-lg">Recent Bookings</CardTitle></CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border text-muted-foreground bg-studio-black/50">
                  <tr>
                    <th className="text-left p-4 font-medium">Date</th>
                    <th className="text-left p-4 font-medium">Ref</th>
                    <th className="text-left p-4 font-medium">Customer</th>
                    <th className="text-left p-4 font-medium">Service</th>
                    <th className="text-right p-4 font-medium">Deposit</th>
                  </tr>
                </thead>
                <tbody>
                  {data.bookings.slice(0, 10).map((b) => (
                    <tr key={b.booking.id} className="border-b border-border last:border-0 hover:bg-studio-black/30">
                      <td className="p-4 text-gray-300 whitespace-nowrap">{new Date(b.booking.date).toLocaleDateString("en-US", {timeZone:"UTC"})}</td>
                      <td className="p-4 font-mono text-studio-gold text-xs">{b.booking.referenceCode}</td>
                      <td className="p-4 text-white">{b.customer.firstName} {b.customer.lastName}</td>
                      <td className="p-4 text-gray-300">{b.service.title}</td>
                      <td className="p-4 text-right text-green-500 font-medium">${(b.netPaid / 100).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}