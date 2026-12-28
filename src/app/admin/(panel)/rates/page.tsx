import { desc, eq } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import {
  giftCardRates, giftCardBrands, countries, currencies, giftCardRateHistories, users,
} from "@/db/schema";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { BrandMark, Flag } from "@/components/brand";
import { RateModal, ToggleRateButton } from "@/components/admin-forms";
import { formatDateTime } from "@/lib/core";
import { asc } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rates Engine" };

export default async function RatesAdminPage() {
  const staff = await requireStaff(["rates.view"]);
  const canManage = ["super_admin", "admin"].includes(staff.role);

  const [rates, brands, countryRows, ccyRows, history] = await Promise.all([
    db.select({
      r: giftCardRates, brandName: giftCardBrands.name, brandColor: giftCardBrands.color,
      brandText: giftCardBrands.textColor, brandImageUrl: giftCardBrands.imageUrl,
      countryName: countries.name, iso2: countries.iso2,
    }).from(giftCardRates)
      .innerJoin(giftCardBrands, eq(giftCardBrands.id, giftCardRates.brandId))
      .innerJoin(countries, eq(countries.id, giftCardRates.countryId))
      .orderBy(asc(giftCardBrands.name)).limit(200),
    db.select({ id: giftCardBrands.id, name: giftCardBrands.name }).from(giftCardBrands).orderBy(asc(giftCardBrands.name)),
    db.select({ id: countries.id, name: countries.name, defaultCurrency: countries.defaultCurrency }).from(countries),
    db.select({ code: currencies.code }).from(currencies),
    db.select({
      h: giftCardRateHistories, brandName: giftCardBrands.name, changerName: users.fullName,
    }).from(giftCardRateHistories)
      .innerJoin(giftCardBrands, eq(giftCardBrands.id, giftCardRateHistories.brandId))
      .leftJoin(users, eq(users.id, giftCardRateHistories.changedBy))
      .orderBy(desc(giftCardRateHistories.createdAt)).limit(15),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader title="Rates engine" description="Country, format and denomination-based trading rates. Every change is versioned."
        actions={canManage ? (
          <RateModal
            brands={brands}
            countries={countryRows}
            currencies={ccyRows.map((c) => c.code)}
          />
        ) : undefined} />
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-[0.68rem] uppercase tracking-[0.12em] text-ink-muted">
                <th className="px-5 py-3.5 font-bold">Brand</th>
                <th className="px-4 py-3.5 font-bold">Country</th>
                <th className="px-4 py-3.5 font-bold">Format</th>
                <th className="px-4 py-3.5 font-bold">Range</th>
                <th className="px-4 py-3.5 font-bold text-right">Sell ×</th>
                <th className="px-4 py-3.5 font-bold text-right">Buy ×</th>
                <th className="px-4 py-3.5 font-bold">Status</th>
                <th className="px-5 py-3.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {rates.map(({ r, brandName, brandColor, brandText, brandImageUrl, countryName, iso2 }) => (
                <tr key={r.id} className="hover:bg-cream/60">
                  <td className="px-5 py-3">
                    <span className="flex items-center gap-2.5">
                      <BrandMark name={brandName} color={brandColor} textColor={brandText} imageUrl={brandImageUrl} size="sm" />
                      <span className="font-semibold text-ink">{brandName}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3"><span className="flex items-center gap-1.5 text-ink-soft"><Flag iso2={iso2} size="sm" />{countryName}</span></td>
                  <td className="px-4 py-3 text-ink-soft">{r.format === "ecode" ? "E-code" : "Physical"}</td>
                  <td className="px-4 py-3 tabular text-ink-soft">{r.currencyCode} {Number(r.minAmount)}–{Number(r.maxAmount)}</td>
                  <td className="px-4 py-3 text-right tabular font-bold text-success">{Number(r.sellRate).toFixed(4)}</td>
                  <td className="px-4 py-3 text-right tabular font-bold text-ink">{Number(r.buyRate).toFixed(4)}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.active ? "active" : "disabled"} /></td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1.5">
                      {canManage && (
                        <>
                          <RateModal
                            brands={brands} countries={countryRows} currencies={ccyRows.map((c) => c.code)}
                            rate={{
                              id: r.id, brandId: r.brandId, countryId: r.countryId, format: r.format,
                              currencyCode: r.currencyCode, minAmount: r.minAmount, maxAmount: r.maxAmount,
                              sellRate: r.sellRate, buyRate: r.buyRate, flatFee: r.flatFee, active: r.active,
                            }}
                          />
                          <ToggleRateButton id={r.id} active={r.active} />
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card>
        <h2 className="font-display text-lg font-semibold text-ink">Recent rate changes</h2>
        <div className="mt-4 space-y-2.5">
          {history.length === 0 && <p className="text-sm text-ink-muted">No changes recorded.</p>}
          {history.map(({ h, brandName, changerName }) => (
            <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                <span className="font-semibold text-ink">{brandName}</span>
                <span className="text-ink-muted"> ({h.format}) sell </span>
                <span className="tabular font-medium text-ink">{h.prevSellRate ?? "—"} → {h.newSellRate}</span>
                <span className="text-ink-muted">, buy </span>
                <span className="tabular font-medium text-ink">{h.prevBuyRate ?? "—"} → {h.newBuyRate}</span>
                {h.reason && <span className="text-ink-muted"> · {h.reason}</span>}
              </span>
              <span className="text-xs text-ink-muted">{changerName ?? "System"} · {formatDateTime(h.createdAt)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
