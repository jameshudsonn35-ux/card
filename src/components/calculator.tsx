"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Search, ChevronDown, ArrowDownUp, Check, Loader2, TrendingUp, Info } from "lucide-react";
import { cn, DarkPanel } from "@/components/ui";
import { getQuoteAction } from "@/actions/trade";
import { BrandMark, Flag } from "@/components/brand";

export type CalcBrand = { id: string; name: string; color: string; textColor: string; imageUrl: string | null; categoryId: string; categoryName: string };
export type CalcCountry = { id: number; name: string; iso2: string; currency: string };
export type CalcCurrency = { code: string; symbol: string; name: string };

export function SearchSelect({
  items, value, onChange, placeholder, renderBadge, disabled,
}: {
  items: { value: string; label: string; sub?: string; color?: string; textColor?: string; imageUrl?: string | null; iso2?: string }[];
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  renderBadge?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const selected = items.find((i) => i.value === value);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const filtered = useMemo(
    () => items.filter((i) => (i.label + (i.sub ?? "")).toLowerCase().includes(query.toLowerCase())),
    [items, query],
  );

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "input-field flex items-center justify-between gap-2 text-left",
          disabled && "opacity-50",
        )}
      >
        {selected ? (
          <span className="flex min-w-0 items-center gap-2.5">
            {selected.iso2 && <Flag iso2={selected.iso2} size="sm" />}
            {renderBadge && selected.color && <BrandMark name={selected.label} color={selected.color} textColor={selected.textColor ?? "#FFFFFF"} imageUrl={selected.imageUrl} size="xs" />}
            <span className="truncate font-medium">{selected.label}</span>
            {selected.sub && <span className="hidden text-xs text-ink-muted sm:inline">{selected.sub}</span>}
          </span>
        ) : (
          <span className="text-ink-muted">{placeholder}</span>
        )}
        <ChevronDown className={cn("size-4 shrink-0 text-ink-muted transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute z-40 mt-2 w-full min-w-60 overflow-hidden rounded-2xl border border-line bg-cream-light shadow-pop">
          <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
            <Search className="size-4 text-ink-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-ink-muted"
            />
          </div>
          <div className="max-h-64 overflow-y-auto p-1.5">
            {filtered.length === 0 && <p className="px-3 py-4 text-center text-sm text-ink-muted">No matches.</p>}
            {filtered.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => { onChange(item.value); setOpen(false); setQuery(""); }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-cream-deep"
              >
                {item.iso2 && <Flag iso2={item.iso2} size="sm" />}
                {renderBadge && item.color && <BrandMark name={item.label} color={item.color} textColor={item.textColor ?? "#FFFFFF"} imageUrl={item.imageUrl} size="xs" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">{item.label}</span>
                  {item.sub && <span className="block truncate text-xs text-ink-muted">{item.sub}</span>}
                </span>
                {item.value === value && <Check className="size-4 shrink-0 text-success" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

type Quote = Awaited<ReturnType<typeof getQuoteAction>>;

export function RateCalculator({
  brands, brandCountries, currencies, defaultCurrency = "NGN", compact,
}: {
  brands: CalcBrand[];
  brandCountries: Record<string, CalcCountry[]>;
  currencies: CalcCurrency[];
  defaultCurrency?: string;
  compact?: boolean;
}) {
  const [direction, setDirection] = useState<"sell" | "buy">("sell");
  const [brandId, setBrandId] = useState(brands[0]?.id ?? "");
  const countries = useMemo(() => brandCountries[brandId] ?? [], [brandId, brandCountries]);
  const [countryId, setCountryId] = useState<string>(String(countries[0]?.id ?? ""));
  const [format, setFormat] = useState<"physical" | "ecode">("ecode");
  const [amount, setAmount] = useState("100");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (countries.length && !countries.find((c) => String(c.id) === countryId)) {
      setCountryId(String(countries[0].id));
    }
  }, [brandId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!brandId || !countryId || !amount || Number(amount) <= 0) { setQuote(null); return; }
    const t = setTimeout(() => {
      start(async () => {
        const q = await getQuoteAction({
          brandId, countryId: Number(countryId), format, amount, direction, displayCurrency: currency,
        });
        setQuote(q);
      });
    }, 350);
    return () => clearTimeout(t);
  }, [brandId, countryId, format, amount, direction, currency]);

  const brandItems = brands.map((b) => ({ value: b.id, label: b.name, sub: b.categoryName, color: b.color, textColor: b.textColor, imageUrl: b.imageUrl }));
  const countryItems = countries.map((c) => ({ value: String(c.id), label: c.name, sub: c.currency, iso2: c.iso2 }));
  const ccySymbol = currencies.find((c) => c.code === currency)?.symbol ?? currency;

  return (
    <div className="card-surface overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div className="flex rounded-full bg-cream-deep p-1">
          {(["sell", "buy"] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDirection(d)}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition-all",
                direction === d ? "bg-ink text-cream shadow-sm" : "text-ink-muted hover:text-ink",
              )}
            >
              {d === "sell" ? "Sell card" : "Buy card"}
            </button>
          ))}
        </div>
        <ArrowDownUp className="size-4 text-ink-muted" />
      </div>

      <div className={cn("grid gap-5 p-5 sm:p-6", !compact && "lg:grid-cols-[1.15fr_1fr]")}>
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[0.83rem] font-semibold text-ink">Gift card brand</label>
            <SearchSelect items={brandItems} value={brandId} onChange={setBrandId} placeholder="Select brand" renderBadge />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[0.83rem] font-semibold text-ink">Issuing country</label>
              <SearchSelect items={countryItems} value={countryId} onChange={setCountryId} placeholder="Select country" />
            </div>
            <div>
              <label className="mb-1.5 block text-[0.83rem] font-semibold text-ink">Card type</label>
              <div className="grid grid-cols-2 gap-1 rounded-[0.85rem] border border-line bg-cream-light p-1">
                {(["ecode", "physical"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={cn(
                      "rounded-lg py-2 text-sm font-semibold transition-all",
                      format === f ? "bg-ink text-cream shadow-sm" : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {f === "ecode" ? "E-code" : "Physical"}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[0.83rem] font-semibold text-ink">
                {direction === "sell" ? "Card balance" : "Denomination"}
              </label>
              <input
                type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)}
                className="input-field tabular text-lg font-semibold" placeholder="100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[0.83rem] font-semibold text-ink">Your currency</label>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="input-field">
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <DarkPanel className={cn("rounded-2xl p-5 sm:p-6", compact && "mt-2")}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-cream/50">
                {direction === "sell" ? "Estimated payout" : "Amount payable"}
              </p>
              {pending && <Loader2 className="size-4 animate-spin text-cream/60" />}
            </div>

            {!quote && !pending && (
              <p className="mt-6 text-sm text-cream/60">Enter an amount to see your live quote.</p>
            )}

            {quote && !quote.available && (
              <div className="mt-5 rounded-xl border border-warning/30 bg-warning/10 p-4">
                <p className="text-sm font-medium text-warning">{quote.reason}</p>
              </div>
            )}

            {quote?.available && (
              <div className="animate-fade-up">
                <p className="mt-3 font-display text-4xl font-semibold tabular tracking-tight">
                  {ccySymbol}{Number(quote.convertedAmount ?? quote.netAmount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className="mt-1 text-sm text-cream/60">
                  {quote.faceCurrency} {Number(quote.netAmount).toLocaleString()} {quote.payoutCurrency !== currency ? `≈ ${currency} estimate` : ""}
                </p>
                <dl className="mt-5 space-y-2.5 border-t border-cream/10 pt-4 text-sm">
                  <div className="flex justify-between"><dt className="text-cream/55">Card balance</dt><dd className="tabular font-medium">{quote.faceCurrency} {Number(quote.faceAmount).toLocaleString()}</dd></div>
                  <div className="flex justify-between"><dt className="text-cream/55">Rate applied</dt><dd className="tabular font-medium">× {quote.appliedRate}</dd></div>
                  <div className="flex justify-between"><dt className="text-cream/55">Fee</dt><dd className="tabular font-medium">{quote.faceCurrency} {quote.fee}</dd></div>
                  <div className="flex justify-between border-t border-cream/10 pt-2.5"><dt className="font-semibold text-cream">{direction === "sell" ? "You receive" : "You pay"}</dt><dd className="tabular font-bold text-cream-dark">{quote.faceCurrency} {Number(quote.netAmount).toLocaleString()}</dd></div>
                </dl>
                {quote.fxNote && (
                  <p className="mt-3 flex items-start gap-1.5 text-[0.7rem] leading-relaxed text-cream/45">
                    <Info className="mt-0.5 size-3 shrink-0" /> {quote.fxNote}
                  </p>
                )}
              </div>
            )}

            <a href={direction === "sell" ? "/register?next=/dashboard/sell" : "/register?next=/dashboard/buy"} className="btn btn-accent mt-6 w-full">
              {direction === "sell" ? "Sell this card" : "Buy this card"}
              <TrendingUp className="size-4" />
            </a>
            {quote?.lastRateUpdate && (
              <p className="mt-3 text-center text-[0.68rem] text-cream/40">
                Rates updated {new Date(quote.lastRateUpdate).toLocaleString()}
              </p>
            )}
        </DarkPanel>
      </div>
    </div>
  );
}
