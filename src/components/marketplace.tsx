"use client";

import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Search, ShoppingBag, X, Minus, Plus, Zap, Loader2, PackageX, ChevronDown, Check, Globe2, Tag } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/components/ui";
import { BrandMark, Flag } from "@/components/brand";
import { createBuyOrderAction } from "@/actions/trade";

export type MarketBrand = { id: string; name: string; color: string; textColor: string; imageUrl: string | null; categoryId: string; categoryName: string; description: string | null };
export type MarketStock = { brandId: string; countryId: number; countryName: string; iso2: string; currency: string; denomination: string; count: number };
export type MarketRate = { brandId: string; countryId: number; buyRate: string; currencyCode: string };

export function MarketplaceBrowser({
  brands, stock, rates, countries, mode, walletBalances, fxMap, preferredCurrency,
}: {
  brands: MarketBrand[];
  stock: MarketStock[];
  rates: MarketRate[];
  countries: { id: number; name: string; iso2: string }[];
  mode: "public" | "shop";
  walletBalances?: Record<string, string>;
  fxMap?: Record<string, number | null>;
  preferredCurrency?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [brandId, setBrandId] = useState("");
  const [countryId, setCountryId] = useState("");
  const [onlyInStock, setOnlyInStock] = useState(true);
  const [picker, setPicker] = useState<"brand" | "country" | null>(null);
  const [checkout, setCheckout] = useState<{ brand: MarketBrand; stock: MarketStock } | null>(null);

  const priceFor = (brandId: string, cId: number, denom: string) => {
    const rate = rates.find((r) => r.brandId === brandId && r.countryId === cId);
    if (!rate) return null;
    return { price: (Number(denom) * Number(rate.buyRate)).toFixed(2), currency: rate.currencyCode };
  };

  const visible = useMemo(() => {
    return brands.filter((b) => {
      if (query && !b.name.toLowerCase().includes(query.toLowerCase())) return false;
      if (brandId && b.id !== brandId) return false;
      const brandStock = stock.filter((s) => s.brandId === b.id);
      if (countryId && !brandStock.some((s) => String(s.countryId) === countryId)) return false;
      if (onlyInStock && !brandStock.some((s) => s.count > 0)) return false;
      return true;
    });
  }, [brands, stock, query, brandId, countryId, onlyInStock]);

  const selectedBrand = brands.find((b) => b.id === brandId);
  const selectedCountry = countries.find((c) => String(c.id) === countryId);
  const hasFilters = Boolean(query || brandId || countryId || !onlyInStock);
  const clearFilters = () => {
    setQuery("");
    setBrandId("");
    setCountryId("");
    setOnlyInStock(true);
  };

  return (
    <div>
      {/* Filters */}
      <div className="card-surface mb-8 p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-ink-muted">Marketplace</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-ink">Find your gift card</h2>
          </div>
          <div className="flex items-center gap-3">
            <p className="text-xs text-ink-muted">
              <span className="font-semibold text-ink">{visible.length}</span> of {brands.length} brands
            </p>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:opacity-75">
                <X className="size-3.5" /> Clear
              </button>
            )}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(280px,1fr)_auto_auto_auto] lg:items-center">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search gift card brands…"
              aria-label="Search gift card brands"
              className="input-field h-12 !pl-12 text-base"
            />
          </div>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label="Choose a gift card brand"
            onClick={() => setPicker("brand")}
            className="input-field flex h-12 items-center justify-between gap-3 text-left lg:!w-52"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              {selectedBrand ? (
                <>
                  <BrandMark name={selectedBrand.name} color={selectedBrand.color} textColor={selectedBrand.textColor} imageUrl={selectedBrand.imageUrl} size="xs" />
                  <span className="truncate font-medium">{selectedBrand.name}</span>
                </>
              ) : (
                <>
                  <Tag className="size-4 shrink-0 text-ink-muted" />
                  <span className="text-ink-muted">All brands</span>
                </>
              )}
            </span>
            <ChevronDown className="size-4 shrink-0 text-ink-muted" />
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label="Choose a country"
            onClick={() => setPicker("country")}
            className="input-field flex h-12 items-center justify-between gap-3 text-left lg:!w-48"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              {selectedCountry ? (
                <>
                  <Flag iso2={selectedCountry.iso2} size="sm" />
                  <span className="truncate font-medium">{selectedCountry.name}</span>
                </>
              ) : (
                <>
                  <Globe2 className="size-4 shrink-0 text-ink-muted" />
                  <span className="text-ink-muted">All countries</span>
                </>
              )}
            </span>
            <ChevronDown className="size-4 shrink-0 text-ink-muted" />
          </button>
          <label className="flex h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-cream-light px-4 text-sm font-semibold text-ink-soft transition-colors hover:border-ink sm:col-span-2 lg:col-span-1 lg:w-36">
            <span>In stock</span>
            <input type="checkbox" checked={onlyInStock} onChange={(e) => setOnlyInStock(e.target.checked)} className="peer sr-only" />
            <span className="relative h-6 w-11 rounded-full bg-cream-deep transition-colors peer-checked:bg-primary peer-checked:[&>span]:translate-x-5 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
              <span className="absolute left-1 top-1 size-4 rounded-full bg-white shadow-sm transition-transform" />
            </span>
          </label>
        </div>
      </div>

      {picker === "brand" && (
        <FilterModal
          title="Choose a brand"
          description="Browse all available gift card brands."
          allLabel="All brands"
          allIcon={<Tag className="size-5 text-ink-muted" />}
          items={brands.map((b) => ({
            value: b.id, label: b.name, sub: b.categoryName,
            color: b.color, textColor: b.textColor, imageUrl: b.imageUrl,
          }))}
          value={brandId}
          onChange={setBrandId}
          onClose={() => setPicker(null)}
          renderBrand
        />
      )}
      {picker === "country" && (
        <FilterModal
          title="Choose a country"
          description="Show cards available in a specific country."
          allLabel="All countries"
          allIcon={<Globe2 className="size-5 text-ink-muted" />}
          items={countries.map((c) => ({ value: String(c.id), label: c.name, iso2: c.iso2 }))}
          value={countryId}
          onChange={setCountryId}
          onClose={() => setPicker(null)}
        />
      )}

      {visible.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line py-16 text-center">
          <PackageX className="size-8 text-ink-muted" />
          <p className="font-medium text-ink">No cards match your filters</p>
          <p className="text-sm text-ink-muted">Try clearing filters or checking back soon — stock updates daily.</p>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="btn btn-outline mt-2 px-5 py-2 text-sm">
              Clear filters
            </button>
          )}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((brand) => (
          <MarketBrandCard
            key={brand.id}
            brand={brand}
            stock={stock.filter((s) => s.brandId === brand.id && s.count > 0)}
            mode={mode}
            priceFor={priceFor}
            onCheckout={(selectedStock) => setCheckout({ brand, stock: selectedStock })}
          />
        ))}
      </div>

      {checkout && (
        <CheckoutModal
          brand={checkout.brand}
          stockList={stock.filter((s) => s.brandId === checkout.brand.id && s.count > 0)}
          rates={rates}
          walletBalances={walletBalances}
          fxMap={fxMap}
          preferredCurrency={preferredCurrency}
          onClose={() => setCheckout(null)}
          onDone={() => { setCheckout(null); router.refresh(); }}
        />
      )}
    </div>
  );
}

function MarketBrandCard({
  brand, stock, mode, priceFor, onCheckout,
}: {
  brand: MarketBrand;
  stock: MarketStock[];
  mode: "public" | "shop";
  priceFor: (brandId: string, countryId: number, denomination: string) => { price: string; currency: string } | null;
  onCheckout: (stock: MarketStock) => void;
}) {
  const [selectedStock, setSelectedStock] = useState<MarketStock | undefined>(stock[0]);
  const stockKey = (item: MarketStock) => `${item.countryId}-${item.currency}-${item.denomination}`;
  const selectedKey = selectedStock ? stockKey(selectedStock) : "";
  const price = selectedStock
    ? priceFor(selectedStock.brandId, selectedStock.countryId, selectedStock.denomination)
    : null;

  return (
    <div className="card-surface relative flex flex-col overflow-hidden p-5 transition-all hover:-translate-y-1 hover:shadow-lift">
      <span className="pointer-events-none absolute -right-12 -top-14 size-32 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative flex items-start gap-3">
        <BrandMark
          name={brand.name}
          color={brand.color}
          textColor={brand.textColor}
          imageUrl={brand.imageUrl}
          size="md"
          fallbackLabel="initials"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate font-display text-lg font-semibold text-ink">{brand.name}</h3>
            <span className="chip shrink-0 bg-cream-deep text-ink-soft">{brand.categoryName}</span>
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            {stock.length > 0 ? `${stock.length} available value${stock.length === 1 ? "" : "s"}` : "Out of stock"}
          </p>
        </div>
      </div>

      <div className="relative mt-4 flex-1">
        {stock.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-cream px-4 py-5 text-sm text-ink-muted">
            Out of stock — check back soon.
          </div>
        ) : (
          <div className="rounded-2xl border border-line bg-cream p-3.5">
            <label htmlFor={`denomination-${brand.id}`} className="mb-2 block text-[0.68rem] font-bold uppercase tracking-[0.14em] text-ink-muted">
              Card value
            </label>
            <div className="relative">
              <select
                id={`denomination-${brand.id}`}
                value={selectedKey}
                onChange={(event) => setSelectedStock(stock.find((s) => stockKey(s) === event.target.value))}
                className="input-field h-12 appearance-none !pr-10 tabular font-semibold"
              >
                {stock.map((s) => (
                  <option key={stockKey(s)} value={stockKey(s)}>
                    {s.countryName} — {s.currency} {Number(s.denomination).toLocaleString()}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            </div>
            {selectedStock && (
              <div className="mt-2.5 flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-xs text-ink-muted">
                  <Flag iso2={selectedStock.iso2} size="sm" />
                  <span className="truncate">{selectedStock.countryName}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {price && <span className="tabular text-xs font-semibold text-ink">{price.currency} {Number(price.price).toLocaleString()}</span>}
                  <span className="chip bg-success-soft text-success"><Zap className="size-3" />{selectedStock.count} left</span>
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {mode === "shop" ? (
        <button
          disabled={!selectedStock}
          onClick={() => selectedStock && onCheckout(selectedStock)}
          className="btn btn-primary mt-4 w-full"
        >
          <ShoppingBag className="size-4" /> Buy now
        </button>
      ) : (
        <a href="/register?next=/dashboard/buy" className="btn btn-primary mt-4 w-full">
          <ShoppingBag className="size-4" /> Sign up to buy
        </a>
      )}
    </div>
  );
}

function FilterModal({
  title, description, allLabel, allIcon, items, value, onChange, onClose, renderBrand = false,
}: {
  title: string;
  description: string;
  allLabel: string;
  allIcon: ReactNode;
  items: {
    value: string; label: string; sub?: string; color?: string; textColor?: string;
    imageUrl?: string | null; iso2?: string;
  }[];
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
  renderBrand?: boolean;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(
    () => items.filter((item) => `${item.label} ${item.sub ?? ""}`.toLowerCase().includes(query.toLowerCase())),
    [items, query],
  );

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const choose = (nextValue: string) => {
    onChange(nextValue);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-modal-title"
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-cream-light shadow-pop sm:max-w-lg sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 id="filter-modal-title" className="font-display text-xl font-semibold text-ink">{title}</h2>
            <p className="mt-1 text-sm text-ink-muted">{description}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full bg-cream-deep text-ink transition-colors hover:bg-cream-dark">
            <X className="size-4" />
          </button>
        </div>
        <div className="border-b border-line p-4 sm:px-6">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search ${title.toLowerCase().replace("choose a ", "")}…`}
              className="input-field h-11 !pl-10"
            />
          </div>
        </div>
        <div className="min-h-0 overflow-y-auto p-3 sm:p-4">
          <button
            type="button"
            onClick={() => choose("")}
            className={cn(
              "mb-1 flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition-colors",
              value ? "hover:bg-cream-deep" : "bg-cream-deep",
            )}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cream-light">{allIcon}</span>
            <span className="flex-1 font-semibold text-ink">{allLabel}</span>
            {!value && <Check className="size-5 text-primary" />}
          </button>
          {filtered.length === 0 && <p className="py-10 text-center text-sm text-ink-muted">No matches found.</p>}
          {filtered.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => choose(item.value)}
              className={cn(
                "flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition-colors",
                value === item.value ? "bg-cream-deep" : "hover:bg-cream-deep",
              )}
            >
              {item.iso2 ? (
                <Flag iso2={item.iso2} size="md" />
              ) : renderBrand && item.color ? (
                <BrandMark
                  name={item.label}
                  color={item.color}
                  textColor={item.textColor ?? "#FFFFFF"}
                  imageUrl={item.imageUrl}
                  size="sm"
                  fallbackLabel="initials"
                  className="!bg-cream-deep !text-ink"
                />
              ) : (
                <span className="size-10 rounded-xl bg-cream-deep" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{item.label}</span>
                {item.sub && <span className="block truncate text-xs text-ink-muted">{item.sub}</span>}
              </span>
              {value === item.value && <Check className="size-5 shrink-0 text-primary" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function CheckoutModal({
  brand, stockList, rates, walletBalances, fxMap, preferredCurrency, onClose, onDone,
}: {
  brand: MarketBrand;
  stockList: MarketStock[];
  rates: MarketRate[];
  walletBalances?: Record<string, string>;
  fxMap?: Record<string, number | null>;
  preferredCurrency?: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [stock, setStock] = useState(stockList[0]);
  const [quantity, setQuantity] = useState(1);
  const [pending, start] = useTransition();
  const rate = rates.find((r) => r.brandId === brand.id && r.countryId === stock.countryId);
  const price = rate ? (Number(stock.denomination) * Number(rate.buyRate)).toFixed(2) : stock.denomination;
  const total = (Number(price) * quantity).toFixed(2);
  // Convert to the customer's preferred (wallet) currency at reference FX
  const fx = stock.currency === preferredCurrency ? 1 : (fxMap?.[stock.currency] ?? null);
  const totalPayable = fx ? (Number(total) * fx).toFixed(2) : null;
  const payCurrency = preferredCurrency ?? stock.currency;
  const balance = walletBalances?.[payCurrency];
  const insufficient = totalPayable !== null && balance !== undefined && Number(totalPayable) > Number(balance);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-cream-light shadow-pop" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="flex items-center gap-3">
            <BrandMark name={brand.name} color={brand.color} textColor={brand.textColor} imageUrl={brand.imageUrl} size="sm" />
            <div>
              <p className="font-display font-semibold text-ink">{brand.name}</p>
              <p className="text-xs text-ink-muted">Instant delivery</p>
            </div>
          </div>
          <button onClick={onClose} className="grid size-8 place-items-center rounded-full hover:bg-cream-deep"><X className="size-4" /></button>
        </div>
        <div className="space-y-4 p-6">
          <div>
            <p className="mb-1.5 text-[0.83rem] font-semibold text-ink">Denomination</p>
            <div className="flex flex-wrap gap-2">
              {stockList.map((s) => (
                <button
                  key={s.denomination}
                  onClick={() => { setStock(s); setQuantity(1); }}
                  className={cn(
                    "rounded-xl border px-4 py-2 text-sm font-semibold tabular transition-all",
                    stock.denomination === s.denomination && stock.countryId === s.countryId
                      ? "border-ink bg-ink text-cream" : "border-line bg-cream text-ink hover:border-ink",
                  )}
                >
                  {s.currency} {Number(s.denomination).toLocaleString()}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-[0.83rem] font-semibold text-ink">Quantity <span className="font-normal text-ink-muted">(max {Math.min(5, stock.count)})</span></p>
            <div className="flex items-center gap-2">
              <button onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="grid size-8 place-items-center rounded-full border border-line hover:bg-cream-deep"><Minus className="size-3.5" /></button>
              <span className="w-8 text-center font-semibold tabular">{quantity}</span>
              <button onClick={() => setQuantity((q) => Math.min(Math.min(5, stock.count), q + 1))} className="grid size-8 place-items-center rounded-full border border-line hover:bg-cream-deep"><Plus className="size-3.5" /></button>
            </div>
          </div>
          <dl className="space-y-2 rounded-2xl bg-cream p-4 text-sm">
            <div className="flex justify-between"><dt className="text-ink-muted">Unit price</dt><dd className="tabular font-medium">{stock.currency} {Number(price).toLocaleString()}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">Service fee</dt><dd className="tabular font-medium">{stock.currency} 0.00</dd></div>
            {totalPayable !== null && stock.currency !== payCurrency && (
              <div className="flex justify-between text-xs"><dt className="text-ink-muted">Reference FX</dt><dd className="tabular font-medium">1 {stock.currency} ≈ {fx?.toLocaleString(undefined, { maximumFractionDigits: 2 })} {payCurrency}</dd></div>
            )}
            <div className="flex justify-between border-t border-line pt-2"><dt className="font-semibold text-ink">Total payable</dt><dd className="tabular font-bold text-ink">{payCurrency} {totalPayable !== null ? Number(totalPayable).toLocaleString() : "—"}</dd></div>
            {balance !== undefined && (
              <div className="flex justify-between text-xs"><dt className="text-ink-muted">Wallet balance ({payCurrency})</dt><dd className={cn("tabular font-medium", insufficient ? "text-danger" : "text-success")}>{Number(balance).toLocaleString()}</dd></div>
            )}
          </dl>
          {totalPayable === null && (
            <p className="rounded-xl bg-danger-soft px-4 py-2.5 text-xs font-medium text-danger">
              Currency conversion is temporarily unavailable. Please try again later.
            </p>
          )}
          {insufficient && (
            <p className="rounded-xl bg-warning-soft px-4 py-2.5 text-xs font-medium text-warning">
              Insufficient {payCurrency} balance — <a href="/dashboard/wallet" className="underline">fund your wallet</a> first.
            </p>
          )}
          <button
            disabled={pending || insufficient || totalPayable === null}
            className="btn btn-primary w-full py-3.5"
            onClick={() => {
              start(async () => {
                const res = await createBuyOrderAction({
                  brandId: brand.id, countryId: stock.countryId,
                  denomination: stock.denomination, quantity,
                });
                if (res.ok) {
                  toast.success(`Order ${res.reference} delivered! View your codes under Transactions.`);
                  onDone();
                } else {
                  toast.error(res.error ?? "Purchase failed.");
                }
              });
            }}
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <ShoppingBag className="size-4" />}
            Pay {payCurrency} {totalPayable !== null ? Number(totalPayable).toLocaleString() : "—"} from wallet
          </button>
          <p className="text-center text-[0.68rem] text-ink-muted">
            {stock.currency !== payCurrency
              ? "Converted figures are estimates based on reference exchange rates. "
              : ""}
            Codes are revealed only to you after payment. All deliveries are audited.
          </p>
        </div>
      </div>
    </div>
  );
}
