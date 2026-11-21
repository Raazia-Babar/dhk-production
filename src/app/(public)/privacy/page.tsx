export default function PrivacyPage() {
  return (
    <div className="bg-studio-black min-h-screen py-20">
      <div className="container mx-auto px-4 max-w-3xl">
        <h1 className="font-heading text-4xl font-bold text-white mb-4">Privacy Policy</h1>
        <p className="text-muted-foreground mb-8">Last updated: November 2026</p>
        
        <div className="prose prose-invert prose-sm md:prose-base max-w-none space-y-6 text-gray-300">
          <section>
            <h2 className="text-white text-xl font-semibold mb-3">1. Information We Collect</h2>
            <p>We collect personal information you provide when booking a session, including your name, email address, and phone number. Payment information is processed securely by Stripe and is never stored on our servers.</p>
          </section>
          
          <section>
            <h2 className="text-white text-xl font-semibold mb-3">2. How We Use Your Information</h2>
            <p>Your information is used to process your booking, send confirmation emails, and communicate with you about your session. We do not sell or share your data with third parties for marketing purposes.</p>
          </section>
          
          <section>
            <h2 className="text-white text-xl font-semibold mb-3">3. Data Security</h2>
            <p>We implement industry-standard security measures to protect your information, including encrypted connections and secure data storage.</p>
          </section>
          
          <section>
            <h2 className="text-white text-xl font-semibold mb-3">4. Your Rights</h2>
            <p>You have the right to request access to, correction of, or deletion of your personal data. Contact us at hello@dhkproductions.com to exercise these rights.</p>
          </section>
        </div>
      </div>
    </div>
  );
}