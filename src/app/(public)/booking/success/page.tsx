import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2 } from "lucide-react";

export default function BookingSuccessPage() {
  return (
    <div className="bg-studio-black min-h-screen flex items-center justify-center py-20 px-4">
      <Card className="bg-studio-dark border-border max-w-md w-full text-center shadow-2xl shadow-black/50">
        <CardContent className="p-8 md:p-10">
          <div className="mx-auto w-20 h-20 bg-green-500/10 border border-green-500/20 rounded-full flex items-center justify-center mb-6 animate-[bounceIn_0.6s_ease-out]">
            <CheckCircle2 className="text-green-500 w-10 h-10" />
          </div>
          <h2 className="text-2xl font-heading font-bold text-white mb-2">Payment Successful!</h2>
          <p className="text-muted-foreground mb-8 leading-relaxed">
            Your deposit has been received. Your booking is now confirmed. A confirmation email is on its way to your inbox.
          </p>
          <Link href="/my-booking">
            <Button className="w-full py-6 text-lg transition-transform hover:scale-105">View My Booking</Button>
          </Link>
        </CardContent>
      </Card>

      {/* Animation for the checkmark */}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes bounceIn {
          0% { transform: scale(0); opacity: 0; }
          50% { transform: scale(1.2); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}} />
    </div>
  );
}