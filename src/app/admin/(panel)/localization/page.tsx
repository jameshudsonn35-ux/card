import { asc } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { countries, currencies, exchangeRates } from "@/db/schema";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { Flag } from "@/components/brand";
import { FxRefreshButton } from "@/components/admin-forms";
import { formatDateTime } from "@/lib/core";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Countries & FX" };

export default async function LocalizationAdminPage() {
  await requireStaff();
  const [countryRows, ccyRows, fxRows, lastUpdate] = await Promise.all([
    db.select().from(countries).orderBy(asc(countries.sortOrder)),
    db.select().from(currencies).orderBy(asc(currencies.code)),
    db.select().from(exchangeRates).orderBy(asc(exchangeRates.targetCurrency)),
    db.select({
      retrievedAt: exchangeRates.retrievedAt,
      source: exchangeRates.source,
    }).from(exchangeRates).orderBy(desc(exchangeRates.retrievedAt)).limit(1),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader title="Countries, currencies & FX" description="Reference exchange rates power display conversions — gift card trading rates are always set separately."
        actions={<FxRefreshButton />} />
      {lastUpdate[0] && (
        <p className="rounded-2xl bg-info-soft px-5 py-3.5 text-sm text-info">
          FX last refreshed {formatDateTime(lastUpdate[0].retrievedAt)} · source: {lastUpdate[0].source}. Conversions shown to users are estimates.
        </p>
      )}
      <p className="text-xs text-ink-muted">
        Exchange rates use the optional ExchangeRate-API key or the free open endpoint, which requires attribution.{" "}
        <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
          ExchangeRate-API
        </a>
      </p>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="overflow-hidden p-0">
          <div className="border-b border-line px-5 py-4"><h2 className="font-display text-lg font-semibold text-ink">Supported countries</h2></div>
          <div className="divide-y divide-line/70">
            {countryRows.map((c) => (
              <div key={c.id} className="flex items-center gap-3 px-5 py-3">
                <Flag iso2={c.iso2} />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-ink">{c.name}</p>
                  <p className="text-xs text-ink-muted">{c.iso2} / {c.iso3} · {c.callingCode}</p>
                </div>
                <span className="chip bg-cream-deep font-bold text-ink">{c.defaultCurrency}</span>
                <StatusBadge status={c.active ? "active" : "disabled"} />
              </div>
            ))}
          </div>
        </Card>
        <div className="space-y-5">
          <Card className="overflow-hidden p-0">
            <div className="border-b border-line px-5 py-4"><h2 className="font-display text-lg font-semibold text-ink">Currencies</h2></div>
            <div className="grid grid-cols-2 divide-x divide-line/70">
              {ccyRows.map((c) => (
                <div key={c.code} className="flex items-center justify-between border-b border-line/70 px-5 py-3">
                  <div>
                    <p className="text-sm font-bold text-ink">{c.code}</p>
                    <p className="text-xs text-ink-muted">{c.name}</p>
                  </div>
                  <span className="tabular text-sm font-semibold text-ink-muted">{c.symbol}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card className="overflow-hidden p-0">
            <div className="border-b border-line px-5 py-4"><h2 className="font-display text-lg font-semibold text-ink">FX rates (USD base)</h2></div>
            <div className="divide-y divide-line/70">
              {fxRows.map((r) => (
                <div key={r.id} className="flex items-center justify-between px-5 py-2.5 text-sm">
                  <span className="font-semibold text-ink">USD → {r.targetCurrency}</span>
                  <span className="tabular text-ink-soft">{Number(r.rate).toLocaleString(undefined, { maximumFractionDigits: 4 })}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
