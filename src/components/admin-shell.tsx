"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard, Users, TrendingUp, ShoppingBag, BadgePercent, Layers,
  Package, ArrowDownToLine, ArrowUpFromLine, Gift, LifeBuoy, FileText,
  Globe2, Settings, ShieldCheck, ScrollText, LogOut, Menu, X, Bell,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/components/ui";
import { Logo } from "@/components/site-header";
import { logoutAction } from "@/actions/auth";

const NAV: { href: string; label: string; icon: LucideIcon; perm: string | null }[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, perm: null },
  { href: "/admin/users", label: "Users", icon: Users, perm: "users.view" },
  { href: "/admin/sell-orders", label: "Sell Orders", icon: TrendingUp, perm: "sell_orders.view" },
  { href: "/admin/buy-orders", label: "Buy Orders", icon: ShoppingBag, perm: "buy_orders.view" },
  { href: "/admin/rates", label: "Rates Engine", icon: BadgePercent, perm: "rates.view" },
  { href: "/admin/catalog", label: "Catalog", icon: Layers, perm: "giftcards.view" },
  { href: "/admin/inventory", label: "Inventory", icon: Package, perm: "inventory.manage" },
  { href: "/admin/deposits", label: "Deposits", icon: ArrowDownToLine, perm: "deposits.view" },
  { href: "/admin/withdrawals", label: "Withdrawals", icon: ArrowUpFromLine, perm: "withdrawals.view" },
  { href: "/admin/referrals", label: "Referrals", icon: Gift, perm: null },
  { href: "/admin/support", label: "Support Tickets", icon: LifeBuoy, perm: "support.manage" },
  { href: "/admin/content", label: "Content & CMS", icon: FileText, perm: "content.manage" },
  { href: "/admin/localization", label: "Countries & FX", icon: Globe2, perm: null },
  { href: "/admin/settings", label: "Settings", icon: Settings, perm: "settings.manage" },
  { href: "/admin/staff", label: "Staff & Roles", icon: ShieldCheck, perm: "settings.manage" },
  { href: "/admin/audit", label: "Audit Logs", icon: ScrollText, perm: "audit.view" },
];

export function AdminShell({
  children, user,
}: {
  children: React.ReactNode;
  user: { fullName: string; role: string; perms: string[] };
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const can = (perm: string | null) =>
    !perm || user.perms.includes("*") || user.perms.includes(perm);
  const items = NAV.filter((n) => can(n.perm));
  const isActive = (href: string) => href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
  const roleLabel = user.role.replace(/_/g, " ");

  const sidebar = (
    <>
      <div className="flex h-16 items-center justify-between border-b border-line px-5">
        <Logo />
        <span className="chip bg-ink text-[0.6rem] font-bold uppercase text-cream">{roleLabel}</span>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[0.83rem] font-medium transition-colors",
              isActive(item.href) ? "bg-ink text-cream shadow-sm" : "text-ink-soft hover:bg-cream-deep hover:text-ink",
            )}
          >
            <item.icon className="size-4" /> {item.label}
          </Link>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <form action={logoutAction}>
          <button className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-danger hover:bg-danger-soft">
            <LogOut className="size-4" /> Sign out
          </button>
        </form>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-cream">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-cream-light lg:flex">
        {sidebar}
      </aside>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-cream/85 px-4 backdrop-blur-xl lg:ml-60 lg:px-8">
        <div className="flex items-center gap-3">
          <button className="grid size-10 place-items-center rounded-xl text-ink lg:hidden" onClick={() => setOpen(true)} aria-label="Menu"><Menu className="size-5" /></button>
          <p className="text-sm text-ink-muted">CardNova <span className="font-semibold text-ink">HQ</span></p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/notifications" className="hidden" aria-hidden><Bell className="size-4" /></Link>
          <span className="grid size-9 place-items-center rounded-xl bg-ink text-xs font-bold text-cream">
            {user.fullName.split(" ").map((w) => w[0]).slice(0, 2).join("")}
          </span>
        </div>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-64 flex-col bg-cream-light shadow-pop">
            <button className="absolute right-3 top-4" onClick={() => setOpen(false)} aria-label="Close"><X className="size-5" /></button>
            {sidebar}
          </div>
        </div>
      )}
      <main className="px-4 py-6 sm:px-6 lg:ml-60 lg:px-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
