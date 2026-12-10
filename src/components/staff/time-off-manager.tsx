"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getMyTimeOffAction, setMyTimeOffAction } from "@/server/actions/time-off";
export default function TimeOffManager() {
  const [days,setDays] = useState<string[]>([]);
  const [day,setDay] = useState("");
  const [busy,setBusy] = useState(true);
  const [message,setMessage] = useState("");
  async function load() { const r = await getMyTimeOffAction(); if (!r.success) throw new Error(r.error); setDays(r.days); }
  useEffect(() => { load().catch(() => setMessage("Unable to load time off.")).finally(() => setBusy(false)); }, []);
  async function update(value:string, unavailable:boolean) {
    setBusy(true); setMessage("");
    try { const r = await setMyTimeOffAction(value,unavailable); if (!r.success) { setMessage(r.error); return; } await load(); setMessage(unavailable ? "Date blocked." : "Date restored to weekly schedule."); if (unavailable) setDay(""); }
    catch { setMessage("Unable to refresh time off. Please reload."); } finally { setBusy(false); }
  }
  return <section className="rounded-xl border border-border p-5 space-y-4">
    <h2 className="text-xl font-bold text-white">Time Off</h2>
    <p className="text-sm text-muted-foreground">Block individual dates without changing your weekly working hours. Existing reservations must be resolved first.</p>
    <div className="flex flex-wrap gap-3"><Input aria-label="Time off date" type="date" value={day} onChange={e=>setDay(e.target.value)} className="max-w-xs"/><Button disabled={busy || !day} onClick={()=>update(day,true)}>Add Time Off</Button></div>
    {message && <p role="status" className="text-sm text-studio-gold">{message}</p>}
    {days.length===0 && !busy && <p className="text-sm text-muted-foreground">No dates blocked.</p>}
    {days.map(d=><div key={d} className="flex items-center justify-between border-t border-border pt-3"><span>{d}</span><Button variant="outline" disabled={busy} onClick={()=>update(d,false)}>Remove</Button></div>)}
  </section>;
}
