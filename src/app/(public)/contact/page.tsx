"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, Phone, MapPin, Loader2, CheckCircle2 } from "lucide-react";
import { sendContactMessageAction } from "@/server/actions/contact";

export default function ContactPage() {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess(false);

    const formData = new FormData(e.currentTarget);
    const result = await sendContactMessageAction(formData);

    if (result.success) {
      setSuccess(true);
      (e.target as HTMLFormElement).reset();
    } else {
      setError(result.error || "Something went wrong.");
    }
    setLoading(false);
  };

  return (
    <div className="bg-studio-black min-h-screen py-20">
      <div className="container mx-auto px-4 max-w-5xl">
        <div className="text-center mb-16">
          <h1 className="font-heading text-4xl font-bold text-white mb-4">Get in Touch</h1>
          <p className="text-muted-foreground">Have a question about our studio? We'd love to hear from you.</p>
        </div>

        <div className="grid md:grid-cols-2 gap-10">
          {/* Contact Info */}
          <div className="space-y-8">
            {/* Contact Info (Same as before) */}
            <div>
              <h3 className="font-heading text-xl text-white mb-6">Contact Information</h3>
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="bg-studio-panel p-3 rounded-full text-studio-gold shrink-0"><MapPin size={20} /></div>
                  <div>
                    <h4 className="font-semibold text-white">Location</h4>
                    <p className="text-sm text-muted-foreground mt-1">123 Studio Avenue<br />New York, NY 10001</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="bg-studio-panel p-3 rounded-full text-studio-gold shrink-0"><Phone size={20} /></div>
                  <div>
                    <h4 className="font-semibold text-white">Phone</h4>
                    <p className="text-sm text-muted-foreground mt-1">(555) 123-4567</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="bg-studio-panel p-3 rounded-full text-studio-gold shrink-0"><Mail size={20} /></div>
                  <div>
                    <h4 className="font-semibold text-white">Email</h4>
                    <p className="text-sm text-muted-foreground mt-1">hello@dhkproductions.com</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <Card className="bg-studio-dark border-border">
            <CardContent className="p-6 md:p-8">
              {success ? (
                <div className="text-center py-12">
                  <CheckCircle2 size={48} className="text-green-500 mx-auto mb-4" />
                  <h3 className="text-xl font-heading font-bold text-white mb-2">Message Sent!</h3>
                  <p className="text-muted-foreground">We'll get back to you as soon as possible.</p>
                  <Button variant="outline" className="mt-6" onClick={() => setSuccess(false)}>Send Another</Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {error && <div className="bg-red-500/10 text-red-500 p-3 rounded text-sm">{error}</div>}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>First Name</Label>
                      <Input name="name" required placeholder="John" className="bg-studio-black border-border" />
                    </div>
                    <div className="space-y-2">
                      <Label>Last Name</Label>
                      <Input name="lastName" placeholder="Doe" className="bg-studio-black border-border" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input name="email" type="email" required placeholder="john@example.com" className="bg-studio-black border-border" />
                  </div>
                  <div className="space-y-2">
                    <Label>Message</Label>
                    <textarea 
                      name="message"
                      required
                      className="flex min-h-[120px] w-full rounded-md border border-border bg-studio-black px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-gold"
                      placeholder="How can we help you?"
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending...</> : "Send Message"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}