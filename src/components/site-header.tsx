"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, LayoutDashboard, LogOut, ChevronDown, Layers } from "lucide-react";
import { cn } from "@/components/ui";
import { logoutAction } from "@/actions/auth";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/buy", label: "Buy Gift Cards" },
  { href: "/sell", label: "Sell Gift Cards" },
  { href: "/rates", label: "Rates" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/support", label: "Support" },
];

export function Logo({ dark }: { dark?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-cream-dark text-ink shadow-sm">
        <Layers className="size-4.5" strokeWidth={2.4} />
      </span>
      <span className={cn("font-display text-[1.35rem] font-semibold tracking-tight", dark ? "text-cream" : "text-ink")}>
        CardNova
      </span>
    </Link>
  );
}

type NavUser = { fullName: string; role: string } | null;

export function SiteHeader({ user }: { user: NavUser }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-line/70 bg-cream/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[4.25rem] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                pathname === item.href ? "bg-cream-dark text-ink" : "text-ink-soft hover:text-ink",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {user ? (
            <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-line bg-cream-light py-1.5 pl-1.5 pr-3 text-sm font-semibold text-ink transition-shadow hover:shadow-card"
              >
                <span className="grid size-7 place-items-center rounded-full bg-ink text-[0.65rem] font-bold text-cream">
                  {user.fullName.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                </span>
                {user.fullName.split(" ")[0]}
                <ChevronDown className="size-3.5 text-ink-muted" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-12 w-48 overflow-hidden rounded-2xl border border-line bg-cream-light p-1.5 shadow-lift" onMouseLeave={() => setMenuOpen(false)}>
                  <Link href="/dashboard" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-ink hover:bg-cream-deep" onClick={() => setMenuOpen(false)}>
                    <LayoutDashboard className="size-4" /> Dashboard
                  </Link>
                  <form action={logoutAction}>
                    <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-danger hover:bg-danger-soft">
                      <LogOut className="size-4" /> Sign out
                    </button>
                  </form>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost px-4">Log in</Link>
              <Link href="/register" className="btn btn-primary">Get started</Link>
            </>
          )}
        </div>
        <button className="grid size-10 place-items-center rounded-xl text-ink lg:hidden" onClick={() => setOpen((v) => !v)} aria-label="Menu">
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-line bg-cream px-4 pb-6 pt-3 lg:hidden">
          <nav className="grid gap-1">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "rounded-xl px-4 py-3 text-[0.95rem] font-medium",
                  pathname === item.href ? "bg-cream-dark text-ink" : "text-ink-soft",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 grid gap-2">
            {user ? (
              <Link href="/dashboard" className="btn btn-primary w-full" onClick={() => setOpen(false)}>Open dashboard</Link>
            ) : (
              <>
                <Link href="/login" className="btn btn-outline w-full" onClick={() => setOpen(false)}>Log in</Link>
                <Link href="/register" className="btn btn-primary w-full" onClick={() => setOpen(false)}>Get started</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
