import Link from "next/link";
import {
  ArrowRight, ShoppingBag, TrendingUp, TrendingDown, CircleDollarSign,
  BadgeCheck, Clock3, Gift, Wallet,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDashboardStats, getUserActivity, getQuickRates } from "@/lib/data";
import { getWalletBalance, getWalletTotals } from "@/lib/fin";
import { WalletCard } from "@/components/wallet-card";
import { ActivityList } from "@/components/activity";
import { BrandMark } from "@/components/brand";
import { Card, EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const [balance, totals, stats, activity, quickRates] = await Promise.all([
    getWalletBalance(user.id, user.preferredCurrency),
    getWalletTotals(user.id, user.preferredCurrency),
    getDashboardStats(user.id),
    getUserActivity(user.id, 6),
    getQuickRates(6),
  ]);
  const firstName = user.fullName.split(" ")[0];

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="relative overflow-hidden rounded-3xl border border-line bg-cream-light p-5 sm:p-6">
        <span className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Welcome back, {firstName}.
          </h1>
          <p className="mt-1 text-sm text-ink-muted">Here is your trading snapshot for today.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/buy" className="btn btn-primary"><ShoppingBag className="size-4" /> Quick buy</Link>
          <Link href="/dashboard/sell" className="btn btn-accent"><TrendingUp className="size-4" /> Quick sell</Link>
          </div>
        </div>
      </div>

      {/* Wallet + stats */}
      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <WalletCard balance={balance} pending={totals.pending} totalEarnings={totals.totalCredited} currency={user.preferredCurrency} />
        <Card className="overflow-hidden">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-ink-muted">Your activity</h2>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {[
              { icon: CircleDollarSign, label: "Total transactions", value: stats.totalTx },
              { icon: BadgeCheck, label: "Successful trades", value: stats.successfulTrades },
              { icon: Clock3, label: "Pending trades", value: stats.pendingTrades },
              { icon: TrendingUp, label: "Cards sold", value: stats.soldCount },
              { icon: ShoppingBag, label: "Cards bought", value: stats.boughtCount },
              { icon: Gift, label: "Referral earnings", value: stats.referralCount },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-cream px-3.5 py-3">
                <div className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary"><s.icon className="size-3.5" /></span>
                  <p className="text-[0.62rem] font-semibold uppercase tracking-wide text-ink-muted">{s.label}</p>
                </div>
                <p className="mt-2 font-display text-2xl font-semibold tabular text-ink">{s.value}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Quick categories */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">Popular right now</h2>
          <Link href="/rates" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-muted hover:text-ink">
            All rates <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
          {quickRates.map((r) => (
            <div key={r.brandId} className="card-surface group relative overflow-hidden p-4">
              <span className="pointer-events-none absolute -right-10 -top-12 size-28 rounded-full bg-primary/10 blur-2xl" />
              <BrandMark
                name={r.name}
                color={r.color}
                textColor={r.textColor}
                imageUrl={r.imageUrl}
                size="sm"
                fallbackLabel="initials"
                className="!bg-cream-deep !text-ink"
              />
              <p className="mt-3 truncate text-sm font-semibold text-ink">{r.name}</p>
              <p className="tabular text-xs text-ink-muted">{(r.sellRate * 100).toFixed(1)}% of value</p>
              <p className={`mt-1.5 flex items-center gap-1 text-[0.7rem] font-semibold ${r.movement > 0.01 ? "text-success" : r.movement < -0.01 ? "text-danger" : "text-ink-muted"}`}>
                {r.movement > 0.01 ? <TrendingUp className="size-3" /> : r.movement < -0.01 ? <TrendingDown className="size-3" /> : null}
                {Math.abs(r.movement) > 0.01 ? `${Math.abs(r.movement).toFixed(1)}%` : "stable"}
                <span className="sr-only">{r.movement > 0 ? "rate increased" : r.movement < 0 ? "rate decreased" : "rate stable"}</span>
              </p>
              <div className="mt-3 flex gap-1.5">
                <Link href={`/dashboard/buy?brand=${r.brandId}`} className="flex-1 rounded-lg bg-primary py-1.5 text-center text-[0.7rem] font-bold text-white transition-opacity hover:opacity-85">Buy</Link>
                <Link href={`/dashboard/sell?brand=${r.brandId}`} className="flex-1 rounded-lg border border-line bg-cream-light py-1.5 text-center text-[0.7rem] font-bold text-ink transition-colors hover:border-primary/40">Sell</Link>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent activity */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">Recent transactions</h2>
          <Link href="/dashboard/transactions" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-muted hover:text-ink">
            View all <ArrowRight className="size-4" />
          </Link>
        </div>
        {activity.length === 0 ? (
          <EmptyState
            title="No transactions yet"
            description="Buy your first gift card or sell one to see activity here."
            action={<Link href="/dashboard/buy" className="btn btn-primary">Browse marketplace</Link>}
          />
        ) : (
          <ActivityList items={activity} />
        )}
      </div>
    </div>
  );
}
