export default function FAQPage() {
  const faqs = [
    { q: "Where is the studio located?", a: "We are located in the heart of the city. Exact address and parking instructions will be sent in your booking confirmation email." },
    { q: "Can I bring my own engineer?", a: "Yes, you are welcome to bring your own engineer. Please note that standard studio rates still apply." },
    { q: "What is your cancellation policy?", a: "Cancellations made 48 hours in advance receive a full refund. Cancellations within 24-48 hours receive a 50% refund. No-shows are charged the full amount." },
    { q: "Do you offer a damage hold?", a: "A $100 refundable damage hold is required for all sessions. This is authorized but not charged unless damages occur." },
    { q: "How long can I book the studio for?", a: "Standard sessions are between 1 and 8 hours. For longer multi-day projects, please contact us directly." },
  ];

  return (
    <div className="bg-studio-black min-h-screen py-20">
      <div className="container mx-auto px-4 max-w-3xl">
        <div className="text-center mb-16">
          <h1 className="font-heading text-4xl font-bold text-white mb-4">Frequently Asked Questions</h1>
          <p className="text-muted-foreground">Everything you need to know before your session.</p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, i) => (
            <details key={i} className="group bg-studio-dark border border-border rounded-lg open:border-studio-gold transition-colors">
              <summary className="flex cursor-pointer items-center justify-between p-6 font-medium text-white marker:content-none">
                {faq.q}
                <span className="transition group-open:rotate-180 text-studio-gold">
                  <svg fill="none" height="24" shapeRendering="geometricPrecision" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 24 24" width="24"><path d="M6 9l6 6 6-6"></path></svg>
                </span>
              </summary>
              <div className="p-6 pt-0 text-muted-foreground text-sm leading-relaxed border-t border-border/50">
                {faq.a}
              </div>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}