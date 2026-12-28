import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq, sql } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { users, countries, wallets, sellOrders, buyOrders, userSecurityEvents, referrals, referralRewards, giftCardBrands } from "@/db/schema";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { Flag } from "@/components/brand";
import { UserActions, RoleSelect } from "@/components/admin-forms";
import { formatDateTime, formatMoney, initials } from "@/lib/core";

export const dynamic = "force-dynamic";

export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff(["users.view"]);
  const { id } = await params;
  const [row] = await db.select({ u: users, countryName: countries.name, iso2: countries.iso2 })
    .from(users).leftJoin(countries, eq(countries.id, users.countryId))
    .where(eq(users.id, id)).limit(1);
  if (!row) notFound();
  const { u } = row;

  const [walletRows, sells, buys, events, refCount, refRewards] = await Promise.all([
    db.select().from(wallets).where(eq(wallets.userId, id)),
    db.select({ reference: sellOrders.reference, amount: sellOrders.amount, currency: sellOrders.currencyCode, status: sellOrders.status, createdAt: sellOrders.createdAt, brandName: giftCardBrands.name })
      .from(sellOrders).innerJoin(giftCardBrands, eq(giftCardBrands.id, sellOrders.brandId))
      .where(eq(sellOrders.userId, id)).orderBy(desc(sellOrders.createdAt)).limit(10),
    db.select({ reference: buyOrders.reference, amount: buyOrders.totalAmount, currency: buyOrders.currencyCode, status: buyOrders.status, createdAt: buyOrders.createdAt, brandName: giftCardBrands.name })
      .from(buyOrders).innerJoin(giftCardBrands, eq(giftCardBrands.id, buyOrders.brandId))
      .where(eq(buyOrders.userId, id)).orderBy(desc(buyOrders.createdAt)).limit(10),
    db.select().from(userSecurityEvents).where(eq(userSecurityEvents.userId, id)).orderBy(desc(userSecurityEvents.createdAt)).limit(10),
    db.select({ count: sql<number>`COUNT(*)::int` }).from(referrals).where(eq(referrals.referrerId, id)).then((r) => r[0]?.count ?? 0),
    db.select({ total: sql<string>`COALESCE(SUM(amount),0)::text` }).from(referralRewards).where(eq(referralRewards.referrerId, id)).then((r) => r[0]?.total ?? "0"),
  ]);

  return (
    <div className="space-y-5">
      <Link href="/admin/users" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" /> All users
      </Link>
      <div className="card-surface flex flex-wrap items-center gap-5 p-6">
        <span className="grid size-16 place-items-center rounded-2xl bg-ink font-display text-xl font-bold text-cream">{initials(u.fullName)}</span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-semibold text-ink">{u.fullName}</h1>
          <p className="text-sm text-ink-muted">{u.email} {u.phone && `· ${u.phone}`}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={u.status} />
            {row.iso2 && <span className="chip bg-cream-deep text-ink-soft"><Flag iso2={row.iso2} size="sm" />{row.countryName}</span>}
            <span className="chip bg-cream-deep text-ink-soft">{u.preferredCurrency}</span>
            <span className="chip bg-cream-deep text-ink-soft">{refCount} referrals · {formatMoney(refRewards, u.preferredCurrency)} earned</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <RoleSelect id={u.id} role={u.role} isSuper={staff.role === "super_admin"} />
          <UserActions id={u.id} status={u.status} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <h2 className="font-display text-lg font-semibold text-ink">Wallets</h2>
          <div className="mt-4 space-y-2.5">
            {walletRows.length === 0 && <p className="text-sm text-ink-muted">No wallets yet.</p>}
            {walletRows.map((w) => (
              <div key={w.id} className="flex items-center justify-between rounded-xl border border-line px-4 py-3">
                <span className="text-sm font-bold text-ink">{w.currencyCode}</span>
                <span className="tabular text-sm font-semibold text-ink">{Number(w.balance).toLocaleString()}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-1 text-xs text-ink-muted">
            <p>Email verified: {u.emailVerifiedAt ? formatDateTime(u.emailVerifiedAt) : "No"}</p>
            <p>Phone verified: {u.phoneVerifiedAt ? formatDateTime(u.phoneVerifiedAt) : "No"}</p>
            <p>Last login: {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}</p>
            <p>Joined: {formatDateTime(u.createdAt)}</p>
          </div>
        </Card>
        <Card>
          <h2 className="font-display text-lg font-semibold text-ink">Recent sell trades</h2>
          <div className="mt-3 space-y-2.5">
            {sells.length === 0 && <p className="text-sm text-ink-muted">No sell trades.</p>}
            {sells.map((s) => (
              <div key={s.reference} className="flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold text-ink">{s.brandName} · {s.currency} {s.amount}</p>
                  <p className="text-xs text-ink-muted">{s.reference}</p>
                </div>
                <StatusBadge status={s.status} />
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="font-display text-lg font-semibold text-ink">Recent purchases</h2>
          <div className="mt-3 space-y-2.5">
            {buys.length === 0 && <p className="text-sm text-ink-muted">No purchases.</p>}
            {buys.map((b) => (
              <div key={b.reference} className="flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold text-ink">{b.brandName} · {b.currency} {b.amount}</p>
                  <p className="text-xs text-ink-muted">{b.reference}</p>
                </div>
                <StatusBadge status={b.status} />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="font-display text-lg font-semibold text-ink">Login & security history</h2>
        <div className="mt-3 space-y-2">
          {events.length === 0 && <p className="text-sm text-ink-muted">No events.</p>}
          {events.map((e) => (
            <div key={e.id} className="flex items-center justify-between text-sm">
              <span className="font-medium capitalize text-ink">{e.type.replace(/_/g, " ")}</span>
              <span className="text-xs text-ink-muted">{e.ip ?? "—"} · {formatDateTime(e.createdAt)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
