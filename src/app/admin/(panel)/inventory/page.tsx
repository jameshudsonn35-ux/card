import { desc, eq, sql } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { giftCardInventory, giftCardBrands, countries } from "@/db/schema";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { BrandMark, Flag } from "@/components/brand";
import { InventoryForm, InventoryToggle } from "@/components/admin-forms";
import { formatDateTime } from "@/lib/core";
import { maskCode, decrypt } from "@/lib/core";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inventory" };

export default async function InventoryAdminPage() {
  await requireStaff(["inventory.manage"]);
  const [summary, items, brands, countryRows] = await Promise.all([
    db.execute(sql`
      SELECT b.name AS brand, c.name AS country, c.iso2, i.denomination::text AS denomination,
        i.currency_code AS currency,
        COUNT(*) FILTER (WHERE i.status = 'available')::int AS available,
        COUNT(*) FILTER (WHERE i.status = 'sold')::int AS sold
      FROM gift_card_inventory i
      JOIN gift_card_brands b ON b.id = i.brand_id
      JOIN countries c ON c.id = i.country_id
      GROUP BY b.name, c.name, c.iso2, i.denomination, i.currency_code
      ORDER BY b.name, i.denomination::numeric
    `).then((r) => r.rows as { brand: string; country: string; iso2: string; denomination: string; currency: string; available: number; sold: number }[]),
    db.select({
      i: giftCardInventory, brandName: giftCardBrands.name, brandColor: giftCardBrands.color,
      brandText: giftCardBrands.textColor, brandImageUrl: giftCardBrands.imageUrl,
      countryName: countries.name, iso2: countries.iso2,
    }).from(giftCardInventory)
      .innerJoin(giftCardBrands, eq(giftCardBrands.id, giftCardInventory.brandId))
      .innerJoin(countries, eq(countries.id, giftCardInventory.countryId))
      .orderBy(desc(giftCardInventory.createdAt)).limit(60),
    db.select({ id: giftCardBrands.id, name: giftCardBrands.name }).from(giftCardBrands).orderBy(giftCardBrands.name),
    db.select({ id: countries.id, name: countries.name, defaultCurrency: countries.defaultCurrency }).from(countries),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader title="Gift card inventory" description="Codes are encrypted at rest. Availability feeds the marketplace automatically."
        actions={<InventoryForm brands={brands} countries={countryRows} />} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {summary.map((s, i) => (
          <Card key={i} className="flex items-center justify-between p-5">
            <div>
              <p className="font-semibold text-ink">{s.brand} · {s.currency} {Number(s.denomination).toLocaleString()}</p>
              <p className="flex items-center gap-1.5 text-xs text-ink-muted"><Flag iso2={s.iso2} size="sm" />{s.country}</p>
            </div>
            <div className="text-right">
              <p className="font-display text-2xl font-semibold tabular text-success">{s.available}</p>
              <p className="text-xs text-ink-muted">{s.sold} sold</p>
            </div>
          </Card>
        ))}
        {summary.length === 0 && <Card className="sm:col-span-2 xl:col-span-3"><p className="py-6 text-center text-sm text-ink-muted">No inventory yet. Add codes to enable instant delivery.</p></Card>}
      </div>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-[0.68rem] uppercase tracking-[0.12em] text-ink-muted">
                <th className="px-5 py-3.5 font-bold">Card</th>
                <th className="px-4 py-3.5 font-bold">Code</th>
                <th className="px-4 py-3.5 font-bold">Source</th>
                <th className="px-4 py-3.5 font-bold">Status</th>
                <th className="px-4 py-3.5 font-bold">Added</th>
                <th className="px-5 py-3.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {items.map(({ i, brandName, brandColor, brandText, brandImageUrl, countryName, iso2 }) => (
                <tr key={i.id} className="hover:bg-cream/60">
                  <td className="px-5 py-3">
                    <span className="flex items-center gap-2.5">
                      <BrandMark name={brandName} color={brandColor} textColor={brandText} imageUrl={brandImageUrl} size="sm" />
                      <span>
                        <span className="block font-semibold text-ink">{brandName} · {i.currencyCode} {Number(i.denomination).toLocaleString()}</span>
                        <span className="flex items-center gap-1 text-xs text-ink-muted"><Flag iso2={iso2} size="sm" />{countryName}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-soft">{maskCode(decrypt(i.codeEncrypted))}</td>
                  <td className="px-4 py-3 text-xs capitalize text-ink-soft">{i.source.replace(/_/g, " ")}</td>
                  <td className="px-4 py-3"><StatusBadge status={i.status} /></td>
                  <td className="px-4 py-3 text-xs text-ink-muted">{formatDateTime(i.createdAt)}</td>
                  <td className="px-5 py-3 text-right"><InventoryToggle id={i.id} status={i.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
