"use client";

import { useState, useEffect, useTransition } from "react";
import { DashboardLayout } from "@/components/shared/dashboard-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Save, Plus, Trash2, Tag } from "lucide-react";
import { getSettingsAction, updateSettingsAction } from "@/server/actions/settings";
import { getPromosAction, createPromoAction, deletePromoAction } from "@/server/actions/promo";
import { motion, AnimatePresence } from "framer-motion";

export default function AdminSettingsPage() {
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();
  const [savedMsg, setSavedMsg] = useState("");
  
  // Settings state
  const [formData, setFormData] = useState({
    studio_name: "", studio_email: "", studio_phone: "",
    opening_hour: "09:00", closing_hour: "22:00", slot_duration: "60",
    deposit_percent: "50", cancel_policy_hours: "48",
  });

  // Promo codes state
  const [promos, setPromos] = useState<any[]>([]);
  const [newPromoCode, setNewPromoCode] = useState("");
  const [newPromoDiscount, setNewPromoDiscount] = useState("10");
  const [promoLoading, setPromoLoading] = useState(false);

  const loadData = async () => {
    const [data, promoData] = await Promise.all([
      getSettingsAction(),
      getPromosAction()
    ]);
    
    setFormData(prev => ({
      ...prev,
      studio_name: data.studio_name || "DHK Productions",
      studio_email: data.studio_email || "hello@dhkproductions.com",
      studio_phone: data.studio_phone || "(555) 123-4567",
      opening_hour: data.opening_hour || "09:00",
      closing_hour: data.closing_hour || "22:00",
      slot_duration: data.slot_duration || "60",
      deposit_percent: data.deposit_percent || "50",
      cancel_policy_hours: data.cancel_policy_hours || "48",
    }));
    
    setPromos(promoData);
    setLoading(false);
  };

  useEffect(() => { void loadData().catch(() => { setLoading(false); setLoadError(true); }); }, []);

  const handleSaveSettings = () => {
    startTransition(async () => {
      const result = await updateSettingsAction({studio_name:formData.studio_name,studio_email:formData.studio_email,studio_phone:formData.studio_phone});
      if (!result.success) { window.alert(result.error || "Unable to save settings."); return; }
      setSavedMsg("Settings saved!");
      setTimeout(() => setSavedMsg(""), 3000);
    });
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoLoading(true);
    const fd = new FormData();
    fd.append("code", newPromoCode);
    fd.append("discount", newPromoDiscount);
    const result = await createPromoAction(fd);
    if (!result.success) { window.alert(result.error || "Unable to create promo."); setPromoLoading(false); return; }
    setNewPromoCode("");
    setNewPromoDiscount("10");
    await loadData();
    setPromoLoading(false);
  };

  const handleDeletePromo = async (id: string) => {
    if (!confirm("Delete this promo code?")) return;
    const result = await deletePromoAction(id);
    if (!result.success) { window.alert(result.error || "Unable to delete promo."); return; }
    await loadData();
  };

  if (loadError) return <DashboardLayout role="admin"><p role="alert" className="text-red-400">Unable to load settings. Refresh to retry.</p></DashboardLayout>;
  if (loading) return <DashboardLayout role="admin"><div className="flex justify-center py-20"><Loader2 className="animate-spin text-studio-gold" /></div></DashboardLayout>;

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">Business Settings</h1>
            <p className="text-muted-foreground mt-1 text-sm">Manage stored studio information and promotions. Booking policies are read-only until confirmed.</p>
          </div>
          <Button onClick={handleSaveSettings} disabled={isPending} className="w-full md:w-auto">
            {isPending ? <Loader2 className="animate-spin mr-2" size={16} /> : <Save size={16} className="mr-2" />}
            Save Settings
          </Button>
        </div>

        {savedMsg && <div className="bg-green-500/10 text-green-500 p-3 rounded-lg text-sm border border-green-500/20">{savedMsg}</div>}

        <div className="grid gap-6">
          {/* Studio Info */}
          <Card className="bg-studio-dark border-border">
            <CardHeader><CardTitle className="text-white text-lg">Studio Information</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Studio Name</Label>
                <Input value={formData.studio_name} onChange={e => setFormData({...formData, studio_name: e.target.value})} className="bg-studio-black border-border" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Contact Email</Label>
                  <Input value={formData.studio_email} onChange={e => setFormData({...formData, studio_email: e.target.value})} className="bg-studio-black border-border" />
                </div>
                <div className="space-y-2">
                  <Label>Contact Phone</Label>
                  <Input value={formData.studio_phone} onChange={e => setFormData({...formData, studio_phone: e.target.value})} className="bg-studio-black border-border" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Operating Hours */}
          <Card className="bg-studio-dark border-border">
            <CardHeader><CardTitle className="text-white text-lg">Operating Hours & Policy</CardTitle><p className="text-xs text-muted-foreground">Current booking configuration (read-only).</p></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Opening Hour (24h)</Label>
                  <Input type="time" value={formData.opening_hour} readOnly disabled className="bg-studio-black border-border" />
                </div>
                <div className="space-y-2">
                  <Label>Closing Hour (24h)</Label>
                  <Input type="time" value={formData.closing_hour} readOnly disabled className="bg-studio-black border-border" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Slot Duration (Min)</Label>
                  <Input type="number" value={formData.slot_duration} readOnly disabled className="bg-studio-black border-border" />
                </div>
                <div className="space-y-2">
                  <Label>Deposit Percentage (%)</Label>
                  <Input type="number" value={formData.deposit_percent} readOnly disabled className="bg-studio-black border-border" />
                </div>
                <div className="space-y-2">
                  <Label>Cancellation (Hours)</Label>
                  <Input type="number" value={formData.cancel_policy_hours} readOnly disabled className="bg-studio-black border-border" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Promo Codes */}
          <Card className="bg-studio-dark border-border">
            <CardHeader>
              <CardTitle className="text-white text-lg flex items-center gap-2">
                <Tag size={18} className="text-studio-gold" /> Promo Codes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Create Form */}
              <form onSubmit={handleCreatePromo} className="flex flex-col md:flex-row gap-3 items-end bg-studio-black p-4 rounded-lg border border-border">
                <div className="space-y-2 flex-1 w-full">
                  <Label>Code</Label>
                  <Input placeholder="e.g. WELCOME10" value={newPromoCode} onChange={e => setNewPromoCode(e.target.value.toUpperCase())} required className="bg-studio-dark border-border uppercase font-mono" />
                </div>
                <div className="space-y-2 w-full md:w-32">
                  <Label>Discount %</Label>
                  <Input type="number" min="1" max="100" value={newPromoDiscount} onChange={e => setNewPromoDiscount(e.target.value)} required className="bg-studio-dark border-border" />
                </div>
                <Button type="submit" disabled={promoLoading} className="w-full md:w-auto">
                  {promoLoading ? <Loader2 size={16} className="animate-spin" /> : <><Plus size={16} className="mr-2" /> Add Code</>}
                </Button>
              </form>

              {/* Existing Promos List */}
              <div className="space-y-2">
                {promos.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No promo codes created yet.</p>}
                <AnimatePresence>
                  {promos.map((p) => (
                    <motion.div 
                      key={p.id}
                      initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }}
                      className="flex items-center justify-between p-3 bg-studio-black border border-border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-studio-gold">{p.code}</span>
                        <span className="text-sm text-gray-300 bg-studio-panel px-2 py-0.5 rounded">{p.discountPercent}% OFF</span>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => handleDeletePromo(p.id)}>
                        <Trash2 size={16} className="text-red-400" />
                      </Button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}