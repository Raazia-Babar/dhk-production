"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, LogIn } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const navLinks = [
  { name: "Home", href: "/" },
  { name: "Services", href: "/services" },
  { name: "Engineers", href: "/engineers" },
  { name: "FAQ", href: "/faq" },
  { name: "Contact", href: "/contact" },
  { name: "My Booking", href: "/my-booking" },
];

export function Header() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-border bg-studio-black/80 backdrop-blur-md">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 z-50 relative">
            <span className="font-heading text-xl font-bold tracking-widest text-white">
              DHK
            </span>
            <span className="font-body text-xs tracking-widest text-studio-gold uppercase mt-1">
              Productions
            </span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "relative hover:text-white transition-colors duration-300 group",
                  pathname === link.href && "text-studio-gold"
                )}
              >
                {link.name}
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-studio-gold transition-all duration-300 group-hover:w-full" />
              </Link>
            ))}
            
            {/* Desktop Login Link */}
            <Link href="/login" className="flex items-center gap-2 border-l border-border pl-6 text-studio-gold hover:text-white transition-colors">
              <LogIn size={16} />
              Login
            </Link>
          </nav>

          <div className="flex items-center gap-4">
            <Link href="/booking" className="hidden md:block">
              <Button className="transition-transform hover:scale-105">Book Now</Button>
            </Link>
            
            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="md:hidden text-white p-2 z-50 relative"
              aria-label="Toggle menu"
            >
              {isOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-40 bg-studio-black md:hidden pt-16"
          >
            <nav className="flex flex-col p-6 gap-2">
              {navLinks.map((link, i) => (
                <motion.div
                  key={link.href}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 * i }}
                >
                  <Link
                    href={link.href}
                    onClick={() => setIsOpen(false)}
                    className={cn(
                      "block py-4 px-4 rounded-lg text-lg font-medium transition-colors",
                      pathname === link.href
                        ? "bg-studio-gold/10 text-studio-gold"
                        : "text-gray-300 hover:bg-studio-panel hover:text-white"
                    )}
                  >
                    {link.name}
                  </Link>
                </motion.div>
              ))}
              
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 * navLinks.length }}
              >
                <Link
                  href="/login"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-2 py-4 px-4 rounded-lg text-lg font-medium text-studio-gold hover:bg-studio-gold/10 transition-colors"
                >
                  <LogIn size={20} />
                  Staff Login
                </Link>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="mt-6"
              >
                <Link href="/booking" onClick={() => setIsOpen(false)}>
                  <Button className="w-full" size="lg">Book Now</Button>
                </Link>
              </motion.div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}