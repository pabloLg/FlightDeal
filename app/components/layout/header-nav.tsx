"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import { Archive, Bell, Home, Settings, TrendingUp } from "lucide-react";

// Dashboard, alerts, trends, archived and settings: search management lives
// inside each search's results page, not in the top nav.
const LINKS = [
  {
    href: "/dashboard",
    label: "Descubrir",
    icon: <Home className="size-4" aria-hidden />,
    match: (p: string) => p === "/dashboard",
  },
  {
    href: "/alerts",
    label: "Alertas",
    icon: <Bell className="size-4" aria-hidden />,
    match: (p: string) => p.startsWith("/alerts"),
  },
  {
    href: "/trends",
    label: "Tendencias",
    icon: <TrendingUp className="size-4" aria-hidden />,
    match: (p: string) => p.startsWith("/trends"),
  },
  {
    href: "/archived",
    label: "Archivados",
    icon: <Archive className="size-4" aria-hidden />,
    match: (p: string) => p.startsWith("/archived"),
  },
  {
    href: "/settings",
    label: "Configuración",
    icon: <Settings className="size-4" aria-hidden />,
    match: (p: string) => p.startsWith("/settings"),
  },
];

export function HeaderNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación principal"
      className="order-last flex w-full flex-wrap items-center gap-x-1 gap-y-0.5 md:order-none md:w-auto md:flex-nowrap"
    >
      {LINKS.map((link) => {
        const active = link.match(pathname);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-10 items-center rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-white/70 hover:text-brand-dark focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:px-3 sm:text-sm",
              active && "bg-white/80 font-semibold text-brand-dark",
            )}
          >
            <span className="flex items-center gap-1.5">
              {link.icon}
              {link.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
