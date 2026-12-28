"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  House, ShoppingBag, Tags, ArrowLeftRight, Wallet,
  Landmark, Gift, Bell, LifeBuoy, UserRound, LogOut, Menu, X, ChevronDown, ArrowRight, MessageCircle,
} from "lucide-react";
import { cn } from "@/components/ui";
import { Logo } from "@/components/site-header";
import { logoutAction } from "@/actions/auth";
import { markNotificationReadAction } from "@/actions/account";
import { formatDateTime } from "@/lib/core";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: House },
  { href: "/dashboard/buy", label: "Buy cards", icon: ShoppingBag },
  { href: "/dashboard/sell", label: "Sell cards", icon: Tags },
  { href: "/dashboard/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/wallet", label: "Wallet", icon: Wallet },
  { href: "/dashboard/withdrawals", label: "Withdrawals", icon: Landmark },
  { href: "/dashboard/referrals", label: "Referrals", icon: Gift },
  { href: "/dashboard/support", label: "Support", icon: LifeBuoy },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
];

const MOBILE_NAV = [
  { href: "/dashboard", label: "Home", icon: House },
  { href: "/dashboard/buy", label: "Buy", icon: ShoppingBag },
  { href: "/dashboard/sell", label: "Sell", icon: Tags },
  { href: "/dashboard/transactions", label: "Activity", icon: ArrowLeftRight },
  { href: "/dashboard/profile", label: "Account", icon: UserRound },
];

function formatSidebarBalance(balance: string | undefined, currency: string): string {
  const amount = Number(balance ?? 0);
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function DashboardShell({
  children, user, unreadCount, notifications, walletBalance,
}: {
  children: React.ReactNode;
  user: { fullName: string; email: string | null; preferredCurrency: string };
  unreadCount: number;
  notifications: { id: string; title: string; body: string; readAt: Date | null; createdAt: Date }[];
  walletBalance?: string;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const initials = user.fullName.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!notificationsRef.current?.contains(event.target as Node)) setNotificationsOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="min-h-screen bg-cream">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-cream-light lg:flex">
        <div className="flex h-16 items-center border-b border-line px-5"><Logo /></div>
        <nav aria-label="Dashboard" className="flex-1 space-y-1.5 overflow-y-auto p-4">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                isActive(item.href)
                  ? "bg-primary/[0.07] text-ink"
                  : "text-ink-soft hover:bg-cream-deep hover:text-ink",
              )}
            >
              <item.icon className={cn(
                "size-[18px] shrink-0 transition-colors",
                isActive(item.href) ? "text-primary" : "text-ink-soft group-hover:text-primary",
              )} />
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.href === "/dashboard/notifications" && unreadCount > 0 && (
                <span className="grid min-w-5 place-items-center rounded-full bg-primary/10 px-1.5 py-0.5 text-[0.65rem] font-bold leading-none text-primary">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="border-t border-line p-4">
          <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-ink p-3 text-cream shadow-lift">
            <span className="pointer-events-none absolute -right-10 -top-12 size-28 rounded-full bg-primary/20 blur-2xl" />
            <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-white">
              <Wallet className="size-5" />
            </span>
            <span className="relative min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{user.fullName}</span>
              <span className="mt-0.5 block truncate text-xs font-medium tabular-nums text-cream/65">
                {formatSidebarBalance(walletBalance, user.preferredCurrency)}
              </span>
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                aria-label="Log out"
                className="relative grid size-10 shrink-0 place-items-center rounded-xl border border-cream/15 bg-cream/10 text-cream/75 transition-colors hover:bg-cream/20 hover:text-white"
              >
                <LogOut className="size-4.5" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Topbar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-cream/85 px-4 backdrop-blur-xl lg:ml-64 lg:px-8">
        <div className="flex items-center gap-3">
          <button className="grid size-10 place-items-center rounded-xl text-ink lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Menu">
            <Menu className="size-5" />
          </button>
          <Link href="/" className="hidden text-sm font-medium text-ink-muted transition-colors hover:text-ink sm:block">← cardnova.app</Link>
        </div>
        <div className="flex items-center gap-2">
          <span className="chip hidden border border-primary/20 bg-primary/10 font-bold text-primary sm:inline-flex">{user.preferredCurrency}</span>
          <div ref={notificationsRef} className="relative">
            <button
              onClick={() => setNotificationsOpen((v) => !v)}
              className="relative grid size-10 place-items-center rounded-xl border border-line bg-cream-light text-ink transition-shadow hover:shadow-card"
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
            >
              <Bell className="size-4.5" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[0.62rem] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>
            {notificationsOpen && (
              <div className="fixed left-4 right-4 top-20 mx-auto w-auto max-w-sm overflow-hidden rounded-2xl border border-line bg-cream-light shadow-lift sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-[calc(100vw-2rem)] sm:max-w-sm">
                <div className="flex items-center justify-between border-b border-line px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">Notifications</p>
                    <p className="text-xs text-ink-muted">{unreadCount} unread</p>
                  </div>
                  <Link href="/dashboard/notifications" onClick={() => setNotificationsOpen(false)} className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                    View all <ArrowRight className="size-3.5" />
                  </Link>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-ink-muted">No notifications yet.</p>
                  ) : notifications.map((item) => (
                    <form key={item.id} action={markNotificationReadAction.bind(null, item.id)} className="border-b border-line last:border-b-0">
                      <button
                        className={cn(
                          "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-cream-deep",
                          !item.readAt && "bg-primary/[0.05]",
                        )}
                      >
                        <span className={cn(
                          "mt-1 size-2 shrink-0 rounded-full",
                          item.readAt ? "bg-line" : "bg-primary",
                        )} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink">{item.title}</span>
                          <span className="mt-0.5 block line-clamp-2 text-xs leading-relaxed text-ink-muted">{item.body}</span>
                          <span className="mt-1 block text-[0.65rem] text-ink-muted">{formatDateTime(item.createdAt)}</span>
                        </span>
                      </button>
                    </form>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="relative">
            <button onClick={() => setUserMenu((v) => !v)} className="flex items-center gap-2 rounded-xl border border-line bg-cream-light py-1.5 pl-1.5 pr-2.5 transition-shadow hover:shadow-card">
              <span className="grid size-8 place-items-center rounded-lg border border-primary/20 bg-primary/10 text-xs font-bold text-primary">{initials}</span>
              <span className="hidden max-w-28 truncate text-sm font-semibold text-ink sm:block">{user.fullName}</span>
              <ChevronDown className="size-3.5 text-ink-muted" />
            </button>
            {userMenu && (
              <div className="absolute right-0 top-12 w-52 overflow-hidden rounded-2xl border border-line bg-cream-light p-1.5 shadow-lift" onMouseLeave={() => setUserMenu(false)}>
                <div className="border-b border-line px-3 py-2.5">
                  <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
                  <p className="truncate text-xs text-ink-muted">{user.email}</p>
                </div>
                <Link href="/dashboard/profile" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-ink hover:bg-cream-deep" onClick={() => setUserMenu(false)}>
                  <UserRound className="size-4" /> Account settings
                </Link>
                <form action={logoutAction}>
                  <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-danger hover:bg-danger-soft">
                    <LogOut className="size-4" /> Sign out
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-cream-light shadow-pop">
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <Logo />
              <button onClick={() => setMobileOpen(false)} aria-label="Close"><X className="size-5" /></button>
            </div>
            <nav aria-label="Dashboard" className="flex-1 space-y-1.5 overflow-y-auto p-4">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                    isActive(item.href)
                      ? "bg-primary/[0.07] text-ink"
                      : "text-ink-soft hover:bg-cream-deep hover:text-ink",
                  )}
                >
                  <item.icon className={cn(
                    "size-[18px] shrink-0 transition-colors",
                    isActive(item.href) ? "text-primary" : "text-ink-soft group-hover:text-primary",
                  )} />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.href === "/dashboard/notifications" && unreadCount > 0 && (
                    <span className="grid min-w-5 place-items-center rounded-full bg-primary/10 px-1.5 py-0.5 text-[0.65rem] font-bold leading-none text-primary">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </Link>
              ))}
            </nav>
            <div className="p-4">
              <Link
                href="/contact"
                onClick={() => setMobileOpen(false)}
                className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-ink p-4 text-cream shadow-lift"
              >
                <span className="pointer-events-none absolute -right-10 -top-12 size-28 rounded-full bg-primary/20 blur-2xl" />
                <span className="relative grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-white">
                  <span className="absolute inset-0 animate-ping rounded-2xl border border-primary/50" />
                  <MessageCircle className="relative size-5" />
                </span>
                <span className="relative min-w-0 flex-1">
                  <span className="block text-sm font-semibold">Need help?</span>
                  <span className="mt-0.5 block text-xs text-cream/60">Contact our support team</span>
                </span>
                <ArrowRight className="relative size-4 text-primary" />
              </Link>
            </div>
          </div>
        </div>
      )}

      <main className="px-4 pb-24 pt-6 sm:px-6 lg:ml-64 lg:px-8 lg:pb-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      {/* Mobile bottom nav */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-40 mx-auto flex max-w-md items-center justify-between rounded-2xl border border-line/90 bg-cream-light/95 px-2 py-2 shadow-lift backdrop-blur-xl lg:hidden"
      >
        {MOBILE_NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[0.65rem] font-semibold transition-colors",
              isActive(item.href) ? "bg-primary/10 text-primary" : "text-ink-muted hover:text-ink",
            )}
          >
            <item.icon className="size-5" />
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
