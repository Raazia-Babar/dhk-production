"use client";

import { useState, useEffect, useTransition } from "react";
import { DashboardLayout } from "@/components/shared/dashboard-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, Trash2, X, User } from "lucide-react";
import { getStaffAction, createStaffAction, deleteStaffAction } from "@/server/actions/staff";
import { motion, AnimatePresence } from "framer-motion";

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const loadStaff = async () => {
    const data = await getStaffAction();
    setStaff(data);
    setLoading(false);
  };

  useEffect(() => { loadStaff(); }, []);

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await createStaffAction(formData);
      if (result.success) {
        setShowForm(false);
        await loadStaff();
      } else {
        setError(result.error || "Something went wrong.");
      }
    });
  };

  const handleDelete = (id: string) => {
    if (!confirm("Remove this staff member?")) return;
    startTransition(async () => {
      await deleteStaffAction(id);
      await loadStaff();
    });
  };

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">Staff</h1>
            <p className="text-muted-foreground mt-1 text-sm">Manage engineers and producers.</p>
          </div>
          <Button onClick={() => setShowForm(!showForm)}>
            {showForm ? <><X size={16} className="mr-2" /> Cancel</> : <><Plus size={16} className="mr-2" /> Add Staff</>}
          </Button>
        </div>

        <AnimatePresence>
          {showForm && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
              <Card className="bg-studio-dark border-studio-gold/50">
                <CardContent className="p-6">
                  {error && <div className="mb-4 text-red-500 text-sm">{error}</div>}
                  <form onSubmit={handleCreate} className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2"><Label>First Name</Label><Input name="firstName" required className="bg-studio-black" /></div>
                      <div className="space-y-2"><Label>Last Name</Label><Input name="lastName" required className="bg-studio-black" /></div>
                    </div>
                    <div className="space-y-2"><Label>Email</Label><Input name="email" type="email" required className="bg-studio-black" /></div>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2"><Label>Phone</Label><Input name="phone" className="bg-studio-black" /></div>
                      <div className="space-y-2"><Label>Password</Label><Input name="password" type="password" required className="bg-studio-black" /></div>
                    </div>
                    <Button type="submit" disabled={isPending}>{isPending ? "Creating..." : "Create Staff"}</Button>
                  </form>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="animate-spin text-studio-gold" /></div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {staff.map(s => (
              <Card key={s.id} className="bg-studio-dark border-border">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-studio-panel flex items-center justify-center"><User className="text-studio-gold" size={18} /></div>
                    <div>
                      <p className="text-white font-medium">{s.firstName} {s.lastName}</p>
                      <p className="text-xs text-muted-foreground">{s.email}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(s.id)} disabled={isPending}>
                    <Trash2 size={16} className="text-red-400" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}