import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-border bg-studio-black py-16 mt-20 relative overflow-hidden">
      {/* Subtle golden glow */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[80%] h-32 bg-studio-gold/5 blur-[100px] pointer-events-none" />
      
      <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-10 relative z-10">
        <div className="col-span-1 md:col-span-2">
          <Link href="/" className="flex items-center gap-2 mb-6">
            <span className="font-heading text-2xl font-bold tracking-widest text-white">DHK</span>
            <span className="text-sm tracking-widest text-studio-gold uppercase mt-1">Productions</span>
          </Link>
          <p className="text-muted-foreground text-sm max-w-sm leading-relaxed">
            Professional recording and podcast studio offering world-class audio production and creative spaces. Your Vision. Our Sound.
          </p>
        </div>
        
        <div>
          <h4 className="font-heading text-white font-semibold mb-6 tracking-wide">Quick Links</h4>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li><Link href="/services" className="hover:text-studio-gold transition-colors">Services</Link></li>
            <li><Link href="/engineers" className="hover:text-studio-gold transition-colors">Engineers</Link></li>
            <li><Link href="/faq" className="hover:text-studio-gold transition-colors">FAQ</Link></li>
            <li><Link href="/contact" className="hover:text-studio-gold transition-colors">Contact</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-heading text-white font-semibold mb-6 tracking-wide">Legal</h4>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li><Link href="/privacy" className="hover:text-studio-gold transition-colors">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-studio-gold transition-colors">Terms & Conditions</Link></li>
            <li><Link href="/refund-policy" className="hover:text-studio-gold transition-colors">Cancellation/Refund</Link></li>
          </ul>
        </div>
      </div>
      
      <div className="container mx-auto px-4 mt-16 pt-8 border-t border-border/50 text-center text-xs text-muted-foreground flex flex-col md:flex-row justify-between items-center gap-4">
        <p>© 2026 DHK Productions. All rights reserved.</p>
        <p>Designed for Creators.</p>
      </div>
    </footer>
  );
}