"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function TestEmailPage() {
  const [status, setStatus] = useState("");

  const testEmail = async () => {
    setStatus("Sending...");
    try {
      const res = await fetch("/api/test-email", { method: "POST" });
      const data = await res.json();
      setStatus(JSON.stringify(data, null, 2));
    } catch (e: any) {
      setStatus("Error: " + e.message);
    }
  };

  return (
    <div className="min-h-screen bg-studio-black flex items-center justify-center p-8">
      <div className="bg-studio-dark border border-border rounded-lg p-8 max-w-2xl w-full">
        <h1 className="text-2xl font-bold text-white mb-4">Test Email</h1>
        <Button onClick={testEmail}>Send Test Email</Button>
        <pre className="mt-4 bg-black p-4 rounded text-xs text-green-400 overflow-auto whitespace-pre-wrap">
          {status}
        </pre>
      </div>
    </div>
  );
}