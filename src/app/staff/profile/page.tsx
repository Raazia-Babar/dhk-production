"use client";

import { useState, useEffect, useTransition } from "react";
import { DashboardLayout } from "@/components/shared/dashboard-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Save, User } from "lucide-react";
import { getMyProfileAction, updateMyProfileAction } from "@/server/actions/profile";

export default function StaffProfilePage() {
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();
  const [profile, setProfile] = useState<any>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const load = async () => {
      const data = await getMyProfileAction();
      setProfile(data);
      setLoading(false);
    };
    load();
  }, []);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateMyProfileAction(formData);
      if (res.success) {
        setMessage("Profile updated successfully!");
        setTimeout(() => setMessage(""), 3000);
      }
    });
  };

  if (loading) return <DashboardLayout role="staff"><div className="flex justify-center py-20"><Loader2 className="animate-spin text-studio-gold" /></div></DashboardLayout>;

  return (
    <DashboardLayout role="staff">
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">My Profile</h1>
          <p className="text-muted-foreground mt-1 text-sm">Update your photo and bio for the public website.</p>
        </div>

        {message && <div className="bg-green-500/10 text-green-500 p-3 rounded-lg text-sm border border-green-500/20">{message}</div>}

        <Card className="bg-studio-dark border-border">
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="flex flex-col md:flex-row gap-6 items-start">
                {/* Photo Preview */}
                <div className="w-32 h-32 rounded-full bg-studio-black border border-border flex items-center justify-center shrink-0 overflow-hidden">
                  {profile?.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.imageUrl} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <User size={48} className="text-studio-gold/50" />
                  )}
                </div>

                <div className="flex-1 space-y-4 w-full">
                  <div className="space-y-2">
                    <Label>Profile Image URL</Label>
                    <Input 
                      name="imageUrl" 
                      defaultValue={profile?.imageUrl || ""} 
                      placeholder="https://example.com/photo.jpg" 
                      className="bg-studio-black border-border" 
                    />
                    <p className="text-xs text-muted-foreground">Paste a direct link to your photo.</p>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Bio / Short Description</Label>
                    <textarea 
                      name="bio" 
                      defaultValue={profile?.bio || ""} 
                      placeholder="Tell clients about your experience and expertise..." 
                      className="flex min-h-[100px] w-full rounded-md border border-border bg-studio-black px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-gold"
                    />
                  </div>
                </div>
              </div>

              <Button type="submit" disabled={isPending} className="w-full md:w-auto">
                {isPending ? <Loader2 className="animate-spin mr-2" size={16} /> : <Save size={16} className="mr-2" />}
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}