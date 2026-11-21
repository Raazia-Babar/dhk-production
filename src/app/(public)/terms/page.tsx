export default function TermsPage() {
  return (
    <div className="bg-studio-black min-h-screen py-20">
      <div className="container mx-auto px-4 max-w-3xl">
        <h1 className="font-heading text-4xl font-bold text-white mb-4">Terms & Conditions</h1>
        <p className="text-muted-foreground mb-8">Last updated: November 2026</p>
        
        <div className="prose prose-invert prose-sm md:prose-base max-w-none space-y-6 text-gray-300">
          <section>
            <h2 className="text-white text-xl font-semibold mb-3">1. Acceptance of Terms</h2>
            <p>By accessing or using DHK Productions' services, you agree to be bound by these Terms. If you do not agree, please do not use our services.</p>
          </section>
          
          <section>
            <h2 className="text-white text-xl font-semibold mb-3">2. Booking & Payments</h2>
            <p>All bookings require a deposit of 50% of the total session cost to confirm your slot. The remaining balance is due at the studio before your session begins. Payments are processed securely through Stripe.</p>
          </section>
          
          <section>
            <h2 className="text-white text-xl font-semibold mb-3">3. Studio Use</h2>
            <p>You agree to treat the studio, equipment, and facilities with care. Any damage caused by you or your party may result in additional charges.</p>
          </section>
          
          <section>
            <h2 className="text-white text-xl font-semibold mb-3">4. Intellectual Property</h2>
            <p>All content, trademarks, and materials on this website are the property of DHK Productions and may not be reproduced without written permission.</p>
          </section>
          
          <section>
            <h2 className="text-white text-xl font-semibold mb-3">5. Limitation of Liability</h2>
            <p>DHK Productions is not liable for any indirect, incidental, or consequential damages arising from your use of our services.</p>
          </section>
        </div>
      </div>
    </div>
  );
}