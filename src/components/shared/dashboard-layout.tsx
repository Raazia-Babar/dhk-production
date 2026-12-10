"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Settings,
  LogOut,
  Music,
  DollarSign,
  Clock,
  Menu,
  X,
  TrendingUp,
  Star,
} from "lucide-react";
import { logoutAction } from "@/server/actions/logout";
import { motion, AnimatePresence } from "framer-motion";

interface DashboardLayoutProps {
  children: ReactNode;
  role: "staff" | "admin";
}

const adminLinks = [
  {
    name: "Overview",
    href: "/admin",
    icon: LayoutDashboard,
  },
  {
    name: "Bookings",
    href: "/admin/bookings",
    icon: CalendarDays,
  },
  {
    name: "Services",
    href: "/admin/services",
    icon: Music,
  },
  {
    name: "Staff",
    href: "/admin/staff",
    icon: Users,
  },
  {
    name: "Staff Availability",
    href: "/admin/staff/availability",
    icon: Clock,
  },
  {
    name: "Reviews",
    href: "/admin/reviews",
    icon: Star,
  },
  {
    name: "Reports",
    href: "/admin/reports",
    icon: TrendingUp,
  },
  {
    name: "Settings",
    href: "/admin/settings",
    icon: Settings,
  },
];

const staffLinks = [
  {
    name: "My Dashboard",
    href: "/staff",
    icon: LayoutDashboard,
  },
  {
    name: "My Bookings",
    href: "/staff/bookings",
    icon: CalendarDays,
  },
  {
    name: "My Availability",
    href: "/staff/availability",
    icon: Clock,
  },
  {
    name: "My Profile & Rates",
    href: "/staff/profile",
    icon: DollarSign,
  },
];

interface SidebarContentProps {
  role: "staff" | "admin";
  pathname: string;
  onClose: () => void;
  mobile?: boolean;
}

function SidebarContent({
  role,
  pathname,
  onClose,
  mobile = false,
}: SidebarContentProps) {
  const links = role === "admin" ? adminLinks : staffLinks;

  return (
    <>
      <div className="h-16 flex items-center justify-between px-6 border-b border-border shrink-0">
        <Link
          href="/"
          onClick={onClose}
          className="flex items-center gap-2"
        >
          <span className="font-heading text-xl font-bold tracking-widest text-white">
            DHK
          </span>

          <span className="text-xs tracking-widest text-studio-gold uppercase mt-1">
            Portal
          </span>
        </Link>

        {mobile && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="text-muted-foreground hover:text-white"
          >
            <X size={20} />
          </button>
        )}
      </div>

      <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
        {links.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href;

          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={onClose}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200",
                isActive
                  ? "bg-studio-gold/10 text-studio-gold border-l-2 border-studio-gold"
                  : "text-muted-foreground hover:bg-studio-panel hover:text-white border-l-2 border-transparent"
              )}
            >
              <Icon size={18} className="shrink-0" />
              <span>{link.name}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-border shrink-0">
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex items-center gap-3 px-4 py-3 w-full rounded-md text-sm font-medium text-muted-foreground hover:bg-studio-panel hover:text-red-400 transition-colors"
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </form>
      </div>
    </>
  );
}

export function DashboardLayout({
  children,
  role,
}: DashboardLayoutProps) {
  const pathname = usePathname();

  const [isMobileMenuOpen, setIsMobileMenuOpen] =
    useState(false);

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const activePath = mounted ? pathname ?? "" : "";

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-studio-black">

      {/* Desktop Sidebar */}
      <aside className="w-64 shrink-0 border-r border-border bg-studio-dark flex-col hidden md:flex h-screen sticky top-0">
        <SidebarContent
          role={role}
          pathname={activePath}
          onClose={closeMobileMenu}
        />
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              key="mobile-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeMobileMenu}
              className="fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-sm"
            />

            <motion.aside
              key="mobile-sidebar"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{
                type: "spring",
                damping: 20,
                stiffness: 200,
              }}
              className="fixed inset-y-0 left-0 w-64 bg-studio-dark border-r border-border z-50 flex flex-col md:hidden"
            >
              <SidebarContent
                role={role}
                pathname={activePath}
                onClose={closeMobileMenu}
                mobile
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">

        {/* Mobile Topbar */}
        <header className="h-16 border-b border-border bg-studio-dark flex items-center justify-between px-4 md:hidden sticky top-0 z-30">

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation"
              aria-expanded={isMobileMenuOpen}
              className="text-white p-1"
            >
              <Menu size={24} />
            </button>

            <span className="font-heading font-bold text-white">
              DHK Portal
            </span>
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              className="text-red-400 text-sm font-medium"
            >
              Sign Out
            </button>
          </form>
        </header>

        {/* Page Content */}
        <div className="p-4 md:p-8 flex-1 overflow-auto">
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            {children}
          </motion.div>
        </div>

      </main>
    </div>
  );
}