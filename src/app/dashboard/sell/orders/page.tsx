import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/db";
import { sellOrders, giftCardBrands, countries } from "@/db/schema";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui";
import { BrandMark, Flag } from "@/components/brand";
import { formatDateTime, formatMoney } from "@/lib/core";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Trades" };

export default async function SellOrdersPage() {
  const user = await requireUser("/dashboard/sell");
  const orders = await db.select({
    id: sellOrders.id, reference: sellOrders.reference, amount: sellOrders.amount,
    currency: sellOrders.currencyCode, payout: sellOrders.payoutAmount,
    payoutCurrency: sellOrders.payoutCurrency, status: sellOrders.status,
    format: sellOrders.format, createdAt: sellOrders.createdAt,
    rejectionReason: sellOrders.rejectionReason,
    brandName: giftCardBrands.name, brandColor: giftCardBrands.color, brandText: giftCardBrands.textColor,
    brandImageUrl: giftCardBrands.imageUrl,
    countryName: countries.name, iso2: countries.iso2,
  }).from(sellOrders)
    .innerJoin(giftCardBrands, eq(giftCardBrands.id, sellOrders.brandId))
    .innerJoin(countries, eq(countries.id, sellOrders.countryId))
    .where(eq(sellOrders.userId, user.id))
    .orderBy(desc(sellOrders.createdAt)).limit(50);

  return (
    <div>
      <PageHeader title="My sell trades" description="Track every submission through verification to payout."
        actions={<Link href="/dashboard/sell" className="btn btn-primary">New trade</Link>} />
      {orders.length === 0 ? (
        <EmptyState title="No trades yet" description="Submit your first gift card and track it here."
          action={<Link href="/dashboard/sell" className="btn btn-primary">Sell a card</Link>} />
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <Link key={o.id} href={`/dashboard/transactions/${o.reference}`} className="card-surface flex flex-wrap items-center gap-4 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lift">
              <BrandMark name={o.brandName} color={o.brandColor} textColor={o.brandText} imageUrl={o.brandImageUrl} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-ink">{o.brandName}</p>
                  <span className="inline-flex items-center gap-1 text-xs text-ink-muted"><Flag iso2={o.iso2} size="sm" />{o.countryName}</span>
                  <span className="text-xs text-ink-muted">· {o.format === "ecode" ? "E-code" : "Physical"}</span>
                </div>
                <p className="mt-1 text-xs text-ink-muted">{o.reference} · {formatDateTime(o.createdAt)}</p>
                {o.status === "rejected" && o.rejectionReason && (
                  <p className="mt-1.5 rounded-lg bg-danger-soft px-2.5 py-1 text-xs font-medium text-danger">Reason: {o.rejectionReason}</p>
                )}
              </div>
              <div className="text-right">
                <p className="tabular text-sm font-bold text-ink">+{formatMoney(o.payout, o.payoutCurrency)}</p>
                <p className="text-xs text-ink-muted">{o.currency} {Number(o.amount).toLocaleString()} card</p>
                <StatusBadge status={o.status} className="mt-1.5" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
