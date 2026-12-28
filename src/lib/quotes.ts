import { eq, and, lte, gte, or, isNull, desc, asc } from "drizzle-orm";
import { db } from "@/db";
import { giftCardRates, exchangeRates, siteSettings, currencies, countries } from "@/db/schema";
import { dec, money, Decimal } from "@/lib/core";

// ---------- Settings ----------
export async function getSetting(key: string, fallback = ""): Promise<string> {
  const [row] = await db.select({ value: siteSettings.value }).from(siteSettings)
    .where(eq(siteSettings.key, key)).limit(1);
  return row?.value ?? fallback;
}

export async function getSettingsGroup(group: string): Promise<Record<string, string>> {
  const rows = await db.select().from(siteSettings).where(eq(siteSettings.group, group));
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function setSetting(key: string, value: string, group = "general") {
  await db.insert(siteSettings).values({ key, value, group })
    .onConflictDoUpdate({ target: siteSettings.key, set: { value, group, updatedAt: new Date() } });
}

// ---------- FX ----------
/** Returns units of `to` per 1 unit of `from`, pivoting through USD base rates. */
export async function fxConvertRate(from: string, to: string): Promise<Decimal | null> {
  if (from === to) return new Decimal(1);
  const rows = await db.select().from(exchangeRates).where(eq(exchangeRates.baseCurrency, "USD"));
  const map = new Map(rows.map((r) => [r.targetCurrency, dec(r.rate)]));
  const fromRate = from === "USD" ? new Decimal(1) : map.get(from);
  const toRate = to === "USD" ? new Decimal(1) : map.get(to);
  if (!fromRate || !toRate) return null;
  return toRate.div(fromRate);
}

export async function convertAmount(amount: string | number, from: string, to: string): Promise<string | null> {
  const rate = await fxConvertRate(from, to);
  if (!rate) return null;
  return dec(amount).mul(rate).toFixed(2);
}

export async function getFxLastUpdated(): Promise<string | null> {
  const [row] = await db.select({ retrievedAt: exchangeRates.retrievedAt }).from(exchangeRates)
    .orderBy(desc(exchangeRates.retrievedAt)).limit(1);
  return row?.retrievedAt?.toISOString() ?? null;
}

// ---------- Gift card trading rates ----------
export type RateRow = typeof giftCardRates.$inferSelect;

export async function findRate(
  brandId: string,
  countryId: number,
  format: "physical" | "ecode",
  amount: string | number,
): Promise<RateRow | null> {
  const amt = money(amount);
  const rows = await db.select().from(giftCardRates).where(
    and(
      eq(giftCardRates.brandId, brandId),
      eq(giftCardRates.countryId, countryId),
      eq(giftCardRates.format, format),
      eq(giftCardRates.active, true),
      lte(giftCardRates.minAmount, amt),
      gte(giftCardRates.maxAmount, amt),
      lte(giftCardRates.effectiveAt, new Date()),
      or(isNull(giftCardRates.expiresAt), gte(giftCardRates.expiresAt, new Date())),
    ),
  ).orderBy(asc(giftCardRates.minAmount)).limit(1);
  return rows[0] ?? null;
}

export type QuoteResult = {
  available: boolean;
  reason?: string;
  rate?: RateRow;
  direction: "sell" | "buy";
  faceAmount: string;
  faceCurrency: string;
  appliedRate?: string;
  fee?: string;
  grossAmount?: string; // payout or price in rate currency
  netAmount?: string; // after fee
  payoutCurrency?: string;
  convertedAmount?: string | null;
  convertedCurrency?: string;
  fxNote?: string;
  quotedAt: string;
  lastRateUpdate?: string | null;
};

export async function buildQuote(input: {
  brandId: string;
  countryId: number;
  format: "physical" | "ecode";
  amount: string;
  direction: "sell" | "buy";
  displayCurrency: string;
}): Promise<QuoteResult> {
  const { brandId, countryId, format, direction } = input;
  const amount = money(input.amount);
  if (!dec(amount).gt(0)) {
    return { available: false, reason: "Enter an amount greater than zero.", direction, faceAmount: amount, faceCurrency: "", quotedAt: new Date().toISOString() };
  }
  const rate = await findRate(brandId, countryId, format, amount);
  const lastRateUpdate = await getFxLastUpdated();
  if (!rate) {
    return {
      available: false,
      reason: "Trading is currently unavailable for this combination. Try another amount or card type.",
      direction, faceAmount: amount, faceCurrency: "", quotedAt: new Date().toISOString(), lastRateUpdate,
    };
  }

  const applied = direction === "sell" ? dec(rate.sellRate) : dec(rate.buyRate);
  const gross = dec(amount).mul(applied);
  const fee = dec(rate.flatFee);
  const rawNet = direction === "sell" ? gross.minus(fee) : gross.plus(fee);
  const net = rawNet.lt(0) ? new Decimal(0) : rawNet;
  const converted = await convertAmount(net.toFixed(2), rate.currencyCode, input.displayCurrency);

  const [lastChange] = await db.select({ updatedAt: giftCardRates.updatedAt }).from(giftCardRates)
    .where(eq(giftCardRates.brandId, brandId)).orderBy(desc(giftCardRates.updatedAt)).limit(1);

  return {
    available: true,
    direction,
    rate,
    faceAmount: amount,
    faceCurrency: rate.currencyCode,
    appliedRate: applied.toString(),
    fee: fee.toFixed(2),
    grossAmount: gross.toFixed(2),
    netAmount: net.toFixed(2),
    payoutCurrency: rate.currencyCode,
    convertedAmount: converted,
    convertedCurrency: input.displayCurrency,
    fxNote: converted && input.displayCurrency !== rate.currencyCode
      ? "Converted figures are estimates based on reference exchange rates."
      : undefined,
    quotedAt: new Date().toISOString(),
    lastRateUpdate: lastChange?.updatedAt?.toISOString() ?? lastRateUpdate,
  };
}

// ---------- Catalog helpers ----------
export async function getActiveCurrencies() {
  return db.select().from(currencies).where(eq(currencies.active, true)).orderBy(asc(currencies.code));
}

export async function getActiveCountries() {
  return db.select().from(countries).where(eq(countries.active, true)).orderBy(asc(countries.sortOrder), asc(countries.name));
}
