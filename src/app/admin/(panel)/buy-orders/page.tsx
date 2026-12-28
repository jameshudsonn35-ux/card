import { desc, eq, sql } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { buyOrders, giftCardBrands, countries, users } from "@/db/schema";
import { PageHeader, StatusBadge, Card } from "@/components/ui";
import { BrandMark } from "@/components/brand";
import { BuyOrderActions } from "@/components/admin-forms";
import { formatDateTime, formatMoney } from "@/lib/core";

export const dynamic = "force-dynamic";
export const metadata = { title: "Buy Orders" };

export default async function BuyOrdersAdminPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireStaff(["buy_orders.view"]);
  const sp = await searchParams;
  const status = sp.status ?? "all";
  const rows = await db.select({
    o: buyOrders, brandName: giftCardBrands.name, brandColor: giftCardBrands.color,
    brandText: giftCardBrands.textColor, brandImageUrl: giftCardBrands.imageUrl,
    countryName: countries.name,
    userName: users.fullName, userEmail: users.email,
  }).from(buyOrders)
    .innerJoin(giftCardBrands, eq(giftCardBrands.id, buyOrders.brandId))
    .innerJoin(countries, eq(countries.id, buyOrders.countryId))
    .innerJoin(users, eq(users.id, buyOrders.userId))
    .where(status === "all" ? sql`true` : eq(buyOrders.status, status as never))
    .orderBy(desc(buyOrders.createdAt)).limit(100);

  return (
    <div className="space-y-5">
      <PageHeader title="Buy orders" description="Purchase orders, fulfilment status and refunds." />
      <div className="flex flex-wrap gap-2">
        {["all", "pending", "fulfilled", "cancelled", "refunded"].map((s) => (
          <a key={s} href={`/admin/buy-orders?status=${s}`} className={`chip px-3.5 py-2 text-xs capitalize ${status === s ? "bg-ink text-cream" : "bg-cream-deep text-ink-soft"}`}>{s}</a>
        ))}
      </div>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-[0.68rem] uppercase tracking-[0.12em] text-ink-muted">
                <th className="px-5 py-3.5 font-bold">Order</th>
                <th className="px-4 py-3.5 font-bold">Customer</th>
                <th className="px-4 py-3.5 font-bold">Item</th>
                <th className="px-4 py-3.5 font-bold text-right">Total</th>
                <th className="px-4 py-3.5 font-bold">Delivery</th>
                <th className="px-4 py-3.5 font-bold">Status</th>
                <th className="px-5 py-3.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {rows.map(({ o, brandName, brandColor, brandText, brandImageUrl, countryName, userName, userEmail }) => (
                <tr key={o.id} className="hover:bg-cream/60">
                  <td className="px-5 py-3">
                    <span className="flex items-center gap-2.5">
                      <BrandMark name={brandName} color={brandColor} textColor={brandText} imageUrl={brandImageUrl} size="sm" />
                      <span>
                        <span className="block font-mono text-xs font-bold text-ink">{o.reference}</span>
                        <span className="text-xs text-ink-muted">{formatDateTime(o.createdAt)}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3"><p className="font-medium text-ink">{userName}</p><p className="text-xs text-ink-muted">{userEmail}</p></td>
                  <td className="px-4 py-3 text-ink-soft">{brandName} {o.currencyCode} {Number(o.denomination)} ×{o.quantity}</td>
                  <td className="px-4 py-3 text-right tabular font-bold text-ink">{formatMoney(o.totalAmount, o.currencyCode)}</td>
                  <td className="px-4 py-3 text-xs text-ink-soft capitalize">{o.deliveryType}</td>
                  <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                  <td className="px-5 py-3 text-right"><BuyOrderActions id={o.id} status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="py-10 text-center text-sm text-ink-muted">No orders in this view.</p>}
      </Card>
    </div>
  );
}
