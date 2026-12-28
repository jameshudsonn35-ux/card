import type { Metadata } from "next";
import { TrendingDown, TrendingUp } from "lucide-react";
import { getRateTable, getCalculatorData } from "@/lib/data";
import { db } from "@/db";
import { giftCardRateHistories } from "@/db/schema";
import { desc, sql } from "drizzle-orm";
import { BrandMark, Flag } from "@/components/brand";
import { RateCalculator } from "@/components/calculator";
import { RateGuide } from "@/components/rate-guide";
import { SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Gift Card Rates" };
export const dynamic = "force-dynamic";

export default async function RatesPage() {
  const [rates, calcData, history] = await Promise.all([
    getRateTable(),
    getCalculatorData(),
    db.select({
      brandId: giftCardRateHistories.brandId,
      createdAt: giftCardRateHistories.createdAt,
    }).from(giftCardRateHistories).orderBy(desc(giftCardRateHistories.createdAt)).limit(300),
  ]);

  // Compute recent movement per brand from stored history
  const movement: Record<string, { sell: number; dir: "up" | "down" | "flat" }> = {};
  const histRows = await db.execute(sql`
    SELECT brand_id AS "brandId", prev_sell_rate::float AS prev, new_sell_rate::float AS next
    FROM gift_card_rate_histories
    WHERE prev_sell_rate IS NOT NULL
    ORDER BY created_at DESC
  `);
  for (const r of histRows.rows as { brandId: string; prev: number; next: number }[]) {
    if (!movement[r.brandId]) {
      const delta = ((r.next - r.prev) / r.prev) * 100;
      movement[r.brandId] = { sell: Math.abs(delta), dir: delta > 0.01 ? "up" : delta < -0.01 ? "down" : "flat" };
    }
  }

  const lastUpdate = rates.reduce<Date | null>((acc, r) => {
    const d = new Date(r.updatedAt);
    return !acc || d > acc ? d : acc;
  }, null);

  return (
    <div>
      <section className="grain relative overflow-hidden border-b border-line bg-cream-light/80">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 top-24 size-[28rem] rounded-full bg-cream-dark/60 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <section className="mx-auto max-w-4xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">Live gift card rates</p>
            <h1 className="font-display mt-3 text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
              Know exactly what your card is worth
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-[1.02rem] leading-relaxed text-ink-muted">
              Real trading rates, transparent quotes and no surprises when your trade is submitted.
            </p>
          </section>

          <section className="mx-auto mt-12 max-w-4xl">
            <RateCalculator
              compact
              brands={calcData.calcBrands}
              brandCountries={calcData.brandCountries}
              currencies={calcData.ccys}
            />
          </section>
        </div>
      </section>

      <section className="border-b border-line bg-cream-light/60 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle
            center
            kicker="Rate table"
            title="Every rate, clearly displayed"
            description="Compare supported brands, countries, formats and current trading ranges."
            accent
          />
          <div className="overflow-hidden rounded-3xl border border-line bg-cream-light shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cream-light px-5 py-4 sm:px-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">Current rate table</h2>
                <p className="mt-0.5 text-xs text-ink-muted">{rates.length} live rate{rates.length === 1 ? "" : "s"} across brands and countries</p>
              </div>
              <RateGuide
                lastUpdated={lastUpdate?.toLocaleString()}
                historyCount={history.length}
                className="!rounded-xl !px-4 !py-2 !text-sm"
              />
            </div>
            <div
              role="region"
              aria-label="Scrollable gift card rates table"
              tabIndex={0}
              className="max-h-[560px] overflow-auto overscroll-x-contain focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            >
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead className="sticky top-0 z-10 bg-cream-light/95 backdrop-blur">
                  <tr className="border-b border-line text-[0.7rem] uppercase tracking-[0.12em] text-ink-muted">
                    <th className="px-6 py-4 font-bold">Brand</th>
                    <th className="px-4 py-4 font-bold">Country</th>
                    <th className="px-4 py-4 font-bold">Format</th>
                    <th className="px-4 py-4 font-bold">Range</th>
                    <th className="px-4 py-4 font-bold text-right">We pay</th>
                    <th className="px-4 py-4 font-bold text-right">You buy at</th>
                    <th className="px-6 py-4 font-bold text-right">Trend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {rates.map((r) => {
                    const mv = movement[r.brandId];
                    return (
                      <tr key={r.id} className="transition-colors hover:bg-cream/60">
                        <td className="px-6 py-3.5">
                          <span className="flex items-center gap-3">
                            <BrandMark name={r.brandName} color={r.brandColor} textColor={r.brandText} imageUrl={r.brandImageUrl} size="sm" />
                            <span className="font-semibold text-ink">{r.brandName}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="flex items-center gap-2 text-ink-soft"><Flag iso2={r.iso2} size="sm" />{r.countryName}</span>
                        </td>
                        <td className="px-4 py-3.5 text-ink-soft">{r.format === "ecode" ? "E-code" : "Physical"}</td>
                        <td className="px-4 py-3.5 tabular text-ink-soft">{r.currencyCode} {Number(r.minAmount)}–{Number(r.maxAmount)}</td>
                        <td className="px-4 py-3.5 text-right"><span className="tabular font-bold text-success">{(Number(r.sellRate) * 100).toFixed(1)}%</span></td>
                        <td className="px-4 py-3.5 text-right"><span className="tabular font-semibold text-ink">{(Number(r.buyRate) * 100).toFixed(1)}%</span></td>
                        <td className="px-6 py-3.5 text-right">
                          {mv && mv.dir !== "flat" ? (
                            <span className={`inline-flex items-center gap-1 text-xs font-semibold ${mv.dir === "up" ? "text-success" : "text-danger"}`}>
                              {mv.dir === "up" ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                              {mv.sell.toFixed(1)}%
                              <span className="sr-only">{mv.dir === "up" ? "rate increased" : "rate decreased"}</span>
                            </span>
                          ) : <span className="text-xs text-ink-muted">—</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <p className="mt-4 text-center text-xs text-ink-muted">
            Rates shown are indicative and refreshed continuously. Final quotes are generated at trade time.
          </p>
        </div>
      </section>
    </div>
  );
}
