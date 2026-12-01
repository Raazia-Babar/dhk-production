"use client";

import { useState, useEffect, useTransition } from "react";
import { DashboardLayout } from "@/components/shared/dashboard-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, Trash2, Edit3, X } from "lucide-react";
import { getServicesAction, createServiceAction, deleteServiceAction } from "@/server/actions/services";
import { motion, AnimatePresence } from "framer-motion";

export default function AdminServicesPage() {
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [isPending, startTransition] = useTransition();

  const loadServices = async () => {
    const data = await getServicesAction();
    setServices(data);
    setLoading(false);
  };

  useEffect(() => { loadServices(); }, []);

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await createServiceAction(formData);
      if (result.success) {
        setShowForm(false);
        await loadServices();
      } else {
        window.alert(result.error || "Unable to create service.");
      }
    });
  };

  const handleDelete = (id: string) => {
    if (!confirm("Delete this service? This cannot be undone.")) return;
    startTransition(async () => {
      const result = await deleteServiceAction(id);
      if (!result.success) { window.alert(result.error || "Unable to delete service."); return; }
      await loadServices();
    });
  };

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">Services</h1>
            <p className="text-muted-foreground mt-1 text-sm">Manage all studio services.</p>
          </div>
          <Button onClick={() => setShowForm(!showForm)}>
            {showForm ? <><X size={16} className="mr-2" /> Cancel</> : <><Plus size={16} className="mr-2" /> New Service</>}
          </Button>
        </div>

        <AnimatePresence>
          {showForm && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
            >
              <Card className="bg-studio-dark border-studio-gold/50">
                <CardContent className="p-6">
                  <form onSubmit={handleCreate} className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Title</Label>
                        <Input name="title" required placeholder="e.g. Vocal Recording" className="bg-studio-black" />
                      </div>
                      <div className="space-y-2">
                        <Label>Price (USD per hour)</Label>
                        <Input name="price" type="number" min="0.01" step="0.01" required placeholder="100" className="bg-studio-black" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Description</Label>
                      <Input name="description" required placeholder="Brief description..." className="bg-studio-black" />
                    </div>
                    <div className="space-y-2">
                      <Label>Image URL (optional)</Label>
                      <Input name="imageUrl" placeholder="https://..." className="bg-studio-black" />
                    </div>
                    <Button type="submit" disabled={isPending}>
                      {isPending ? "Saving..." : "Create Service"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="animate-spin text-studio-gold" /></div>
        ) : (
          <div className="grid gap-4">
            {services.map(s => (
              <Card key={s.id} className="bg-studio-dark border-border">
                <CardContent className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    {s.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.imageUrl} alt={s.title} className="w-16 h-16 rounded object-cover shrink-0" />
                    )}
                    <div className="min-w-0">
                      <h3 className="font-semibold text-white truncate">{s.title}</h3>
                      <p className="text-sm text-muted-foreground truncate">{s.description}</p>
                      <p className="text-sm text-studio-gold font-medium">${s.price / 100}/hr</p>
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