"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Plus, ArrowUpRight, TrendingUp } from "lucide-react";
import { DarkPanel } from "@/components/ui";

export function WalletCard({
  balance, pending, totalEarnings, currency, onFund, variant = "dashboard",
}: {
  balance: string;
  pending: string;
  totalEarnings: string;
  currency: string;
  onFund?: () => void;
  variant?: "dashboard" | "wallet";
}) {
  const [hidden, setHidden] = useState(false);
  const fmt = (v: string) =>
    hidden ? "••••••" : Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  if (variant === "dashboard") {
    return (
      <DarkPanel className="rounded-3xl shadow-lift" contentClassName="p-6 sm:p-8">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cream/50">Available balance</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-sm font-semibold text-cream-dark">{currency}</span>
              <span className="font-display text-4xl font-semibold tabular tracking-tight sm:text-5xl">{fmt(balance)}</span>
            </div>
          </div>
          <button
            onClick={() => setHidden((value) => !value)}
            className="grid size-9 place-items-center rounded-xl border border-cream/15 transition-colors hover:bg-cream/10"
            aria-label={hidden ? "Show balance" : "Hide balance"}
          >
            {hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-cream/10 bg-cream/[0.06] p-3.5">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-cream/45">Pending</p>
            <p className="mt-1 font-semibold tabular">{currency} {fmt(pending)}</p>
          </div>
          <div className="rounded-2xl border border-cream/10 bg-cream/[0.06] p-3.5">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-cream/45">Total credited</p>
            <p className="mt-1 flex items-center gap-1 font-semibold tabular text-success">
              <TrendingUp className="size-3.5" /> {currency} {fmt(totalEarnings)}
            </p>
          </div>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
          <Link href="/dashboard/wallet" className="btn btn-accent w-full justify-center px-5 py-2.5 text-sm sm:w-auto">
            <Plus className="size-4" /> Fund wallet
          </Link>
          <Link href="/dashboard/withdrawals" className="btn w-full justify-center px-5 py-2.5 text-sm text-cream ring-1 ring-cream/25 hover:bg-cream hover:text-ink sm:w-auto">
            <ArrowUpRight className="size-4" /> Withdraw
          </Link>
        </div>
      </DarkPanel>
    );
  }

  return (
    <section className="min-h-[327px] overflow-hidden rounded-3xl border border-line bg-white shadow-card">
      <div className="relative overflow-hidden bg-ink px-6 py-6 text-cream sm:px-8 sm:py-8">
        <div className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full bg-primary/25 blur-3xl" />
        <div className="grain pointer-events-none absolute inset-0 opacity-20" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cream/50">Available balance</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-sm font-semibold text-cream-dark">{currency}</span>
              <span className="font-display text-4xl font-semibold tabular tracking-tight sm:text-5xl">{fmt(balance)}</span>
            </div>
          </div>
          <button
            onClick={() => setHidden((v) => !v)}
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-cream/15 text-cream transition-colors hover:bg-cream/10"
            aria-label={hidden ? "Show balance" : "Hide balance"}
          >
            {hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>
      <div className="p-5 sm:p-6">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-line/70 bg-cream-light p-3.5 sm:p-4">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-ink-muted">Pending</p>
            <p className="mt-1.5 font-semibold tabular text-ink">{currency} {fmt(pending)}</p>
          </div>
          <div className="rounded-2xl border border-line/70 bg-cream-light p-3.5 sm:p-4">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-ink-muted">Total credited</p>
            <p className="mt-1.5 flex items-center gap-1 font-semibold tabular text-success">
              <TrendingUp className="size-3.5" /> {currency} {fmt(totalEarnings)}
            </p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {onFund ? (
            <button type="button" onClick={onFund} aria-haspopup="dialog" className="btn btn-accent w-full justify-center px-4 py-3 text-sm">
              <Plus className="size-4" /> Fund wallet
            </button>
          ) : (
            <Link href="/dashboard/wallet" className="btn btn-accent w-full justify-center px-4 py-3 text-sm"><Plus className="size-4" /> Fund wallet</Link>
          )}
          <Link href="/dashboard/withdrawals" className="btn btn-outline w-full justify-center px-4 py-3 text-sm">
            <ArrowUpRight className="size-4" /> Withdraw
          </Link>
        </div>
      </div>
    </section>
  );
}
