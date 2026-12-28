import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { sellOrders, giftCardBrands, countries, users } from "@/db/schema";
import { PageHeader, StatusBadge, Card } from "@/components/ui";
import { BrandMark, Flag } from "@/components/brand";
import { formatDateTime, formatMoney } from "@/lib/core";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sell Orders" };

const QUEUE_TABS = [
  ["all", "All"], ["submitted", "Submitted"], ["under_review", "Under review"],
  ["verification", "Verifying"], ["awaiting_info", "Awaiting info"], ["approved", "Approved"], ["rejected", "Rejected"],
];

export default async function SellOrdersAdminPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireStaff(["sell_orders.view"]);
  const sp = await searchParams;
  const status = sp.status ?? "all";

  const rows = await db.select({
    o: sellOrders, brandName: giftCardBrands.name, brandColor: giftCardBrands.color,
    brandText: giftCardBrands.textColor, brandImageUrl: giftCardBrands.imageUrl,
    countryName: countries.name, iso2: countries.iso2,
    userName: users.fullName, userEmail: users.email,
  }).from(sellOrders)
    .innerJoin(giftCardBrands, eq(giftCardBrands.id, sellOrders.brandId))
    .innerJoin(countries, eq(countries.id, sellOrders.countryId))
    .innerJoin(users, eq(users.id, sellOrders.userId))
    .where(status === "all" ? sql`true` : eq(sellOrders.status, status as never))
    .orderBy(desc(sellOrders.createdAt)).limit(100);

  const counts = await db.execute(sql`
    SELECT status, COUNT(*)::int AS count FROM sell_orders GROUP BY status
  `).then((r) => r.rows as { status: string; count: number }[]);
  const countMap = Object.fromEntries(counts.map((c) => [c.status, c.count]));

  return (
    <div className="space-y-5">
      <PageHeader title="Sell order verification" description="Review submissions, verify cards, and approve payouts. Every action is audited." />
      <div className="flex flex-wrap gap-2">
        {QUEUE_TABS.map(([key, label]) => (
          <Link key={key} href={`/admin/sell-orders?status=${key}`}
            className={`chip px-3.5 py-2 text-xs ${status === key ? "bg-ink text-cream" : "bg-cream-deep text-ink-soft hover:bg-cream-dark"}`}>
            {label}{key !== "all" && countMap[key] ? ` · ${countMap[key]}` : ""}
          </Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <Card><p className="py-10 text-center text-sm text-ink-muted">No orders in this queue.</p></Card>
      ) : (
        <div className="space-y-3">
          {rows.map(({ o, brandName, brandColor, brandText, brandImageUrl, countryName, iso2, userName, userEmail }) => (
            <Link key={o.id} href={`/admin/sell-orders/${o.id}`}
              className="card-surface flex flex-wrap items-center gap-4 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lift">
              <BrandMark name={brandName} color={brandColor} textColor={brandText} imageUrl={brandImageUrl} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-ink">{brandName}</p>
                  <span className="inline-flex items-center gap-1 text-xs text-ink-muted"><Flag iso2={iso2} size="sm" />{countryName}</span>
                  <span className="text-xs text-ink-muted">· {o.format === "ecode" ? "E-code" : "Physical"}</span>
                </div>
                <p className="mt-1 text-xs text-ink-muted">{o.reference} · {userName} ({userEmail}) · {formatDateTime(o.createdAt)}</p>
              </div>
              <div className="text-right">
                <p className="tabular text-sm font-bold text-ink">{o.currencyCode} {Number(o.amount).toLocaleString()}</p>
                <p className="text-xs text-ink-muted">pays {formatMoney(o.payoutAmount, o.payoutCurrency)}</p>
                <StatusBadge status={o.status} className="mt-1.5" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
