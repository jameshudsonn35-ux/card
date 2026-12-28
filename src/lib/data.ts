import { eq, and, asc, desc, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  giftCardCategories, giftCardBrands, giftCardBrandCountries, countries,
  currencies, faqs, testimonials, blogPosts, websitePages, sellOrders, buyOrders,
  giftCardRates, deposits, withdrawals,
} from "@/db/schema";
import type { CalcBrand, CalcCountry, CalcCurrency } from "@/components/calculator";

export async function getCatalog() {
  const cats = await db.select().from(giftCardCategories)
    .where(eq(giftCardCategories.active, true)).orderBy(asc(giftCardCategories.displayOrder));
  const brands = await db.select().from(giftCardBrands)
    .where(eq(giftCardBrands.active, true)).orderBy(asc(giftCardBrands.displayOrder));
  return { cats, brands };
}

export async function getCalculatorData(defaultCurrency?: string) {
  const { cats, brands } = await getCatalog();
  const bcs = await db.select({
    brandId: giftCardBrandCountries.brandId,
    id: countries.id, name: countries.name, iso2: countries.iso2, currency: countries.defaultCurrency,
  }).from(giftCardBrandCountries)
    .innerJoin(countries, eq(countries.id, giftCardBrandCountries.countryId))
    .where(and(eq(giftCardBrandCountries.active, true), eq(countries.active, true)));

  const brandCountries: Record<string, CalcCountry[]> = {};
  for (const bc of bcs) {
    (brandCountries[bc.brandId] ??= []).push({ id: bc.id, name: bc.name, iso2: bc.iso2, currency: bc.currency });
  }
  // Only brands that actually trade somewhere
  const calcBrands: CalcBrand[] = brands
    .filter((b) => brandCountries[b.id]?.length)
    .map((b) => ({
      id: b.id, name: b.name, color: b.color, textColor: b.textColor,
      imageUrl: b.imageUrl,
      categoryId: b.categoryId,
      categoryName: cats.find((c) => c.id === b.categoryId)?.name ?? "",
    }));
  const ccys: CalcCurrency[] = (await db.select().from(currencies).where(eq(currencies.active, true)).orderBy(asc(currencies.code)))
    .map((c) => ({ code: c.code, symbol: c.symbol, name: c.name }));
  return { calcBrands, brandCountries, ccys };
}

export async function getPublicFaqs(limit?: number) {
  return db.select().from(faqs).where(eq(faqs.active, true))
    .orderBy(asc(faqs.displayOrder)).limit(limit ?? 50);
}

export async function getPublishedTestimonials(featuredOnly = false) {
  const conds = [eq(testimonials.approved, true)];
  if (featuredOnly) conds.push(eq(testimonials.featured, true));
  return db.select().from(testimonials).where(and(...conds)).orderBy(desc(testimonials.createdAt)).limit(12);
}

export async function getBlogPosts(limit = 12) {
  return db.select().from(blogPosts).where(eq(blogPosts.published, true))
    .orderBy(desc(blogPosts.publishedAt)).limit(limit);
}

export async function getBlogPost(slug: string) {
  const [post] = await db.select().from(blogPosts).where(eq(blogPosts.slug, slug)).limit(1);
  return post ?? null;
}

export async function getPage(slug: string) {
  const [page] = await db.select().from(websitePages)
    .where(and(eq(websitePages.slug, slug), eq(websitePages.status, "published"))).limit(1);
  return page ?? null;
}

export async function getPublicStats() {
  const [sellAgg] = await db.execute(sql`
    SELECT COUNT(*)::int AS count, COALESCE(SUM(payout_amount),0)::text AS volume
    FROM sell_orders WHERE status IN ('approved','completed')
  `).then((r) => r.rows as { count: number; volume: string }[]);
  const [buyAgg] = await db.execute(sql`
    SELECT COUNT(*)::int AS count, COALESCE(SUM(total_amount),0)::text AS volume
    FROM buy_orders WHERE status = 'fulfilled'
  `).then((r) => r.rows as { count: number; volume: string }[]);
  const [brandCount] = await db.select({ count: sql<number>`COUNT(*)::int` }).from(giftCardBrands)
    .where(eq(giftCardBrands.active, true));
  const [countryCount] = await db.select({ count: sql<number>`COUNT(DISTINCT ${giftCardBrandCountries.countryId})::int` })
    .from(giftCardBrandCountries).where(eq(giftCardBrandCountries.active, true));
  return {
    completedTrades: (sellAgg?.count ?? 0) + (buyAgg?.count ?? 0),
    brands: brandCount?.count ?? 0,
    countries: countryCount?.count ?? 0,
    avgProcessing: "12 min",
  };
}

export async function getMarketplaceView() {
  const { cats, brands } = await getCatalog();
  const stockRows = await db.execute(sql`
    SELECT i.brand_id AS "brandId", i.country_id AS "countryId",
           c.name AS "countryName", c.iso2 AS "iso2", i.currency_code AS "currency",
           i.denomination::text AS "denomination", COUNT(*)::int AS "count"
    FROM gift_card_inventory i
    JOIN countries c ON c.id = i.country_id
    WHERE i.status = 'available'
    GROUP BY i.brand_id, i.country_id, c.name, c.iso2, i.currency_code, i.denomination
    ORDER BY i.denomination::numeric ASC
  `);
  const rateRows = await db.select({
    brandId: giftCardRates.brandId, countryId: giftCardRates.countryId,
    buyRate: giftCardRates.buyRate, currencyCode: giftCardRates.currencyCode,
  }).from(giftCardRates).where(eq(giftCardRates.active, true));

  const countryRows = await db.select().from(countries).where(eq(countries.active, true));
  return {
    brands: brands.filter((b) => b.buyEnabled).map((b) => ({
      id: b.id, name: b.name, color: b.color, textColor: b.textColor,
      imageUrl: b.imageUrl,
      categoryId: b.categoryId, categoryName: cats.find((c) => c.id === b.categoryId)?.name ?? "",
      description: b.description,
    })),
    stock: stockRows.rows as {
      brandId: string; countryId: number; countryName: string; iso2: string;
      currency: string; denomination: string; count: number;
    }[],
    rates: rateRows,
    categories: cats.map((c) => ({ id: c.id, name: c.name })),
    countries: countryRows.map((c) => ({ id: c.id, name: c.name, iso2: c.iso2 })),
  };
}

export type ActivityItem = {
  kind: "sell" | "buy" | "deposit" | "withdrawal";
  reference: string;
  title: string;
  amount: string;
  currency: string;
  status: string;
  date: Date;
  brandColor?: string | null;
  brandText?: string | null;
  brandImageUrl?: string | null;
  brandName?: string | null;
};

export async function getUserActivity(userId: string, limit = 8): Promise<ActivityItem[]> {
  const [sells, buys, deps, wds] = await Promise.all([
    db.select({
      reference: sellOrders.reference, amount: sellOrders.payoutAmount,
      currency: sellOrders.payoutCurrency, status: sellOrders.status, date: sellOrders.createdAt,
      brandName: giftCardBrands.name, brandColor: giftCardBrands.color, brandText: giftCardBrands.textColor,
      brandImageUrl: giftCardBrands.imageUrl,
    }).from(sellOrders).innerJoin(giftCardBrands, eq(giftCardBrands.id, sellOrders.brandId))
      .where(eq(sellOrders.userId, userId)).orderBy(desc(sellOrders.createdAt)).limit(limit),
    db.select({
      reference: buyOrders.reference, amount: buyOrders.totalAmount,
      currency: buyOrders.currencyCode, status: buyOrders.status, date: buyOrders.createdAt,
      brandName: giftCardBrands.name, brandColor: giftCardBrands.color, brandText: giftCardBrands.textColor,
      brandImageUrl: giftCardBrands.imageUrl,
    }).from(buyOrders).innerJoin(giftCardBrands, eq(giftCardBrands.id, buyOrders.brandId))
      .where(eq(buyOrders.userId, userId)).orderBy(desc(buyOrders.createdAt)).limit(limit),
    db.select({
      reference: deposits.reference, amount: deposits.amount,
      currency: deposits.currencyCode, status: deposits.status, date: deposits.createdAt,
    }).from(deposits).where(eq(deposits.userId, userId)).orderBy(desc(deposits.createdAt)).limit(limit),
    db.select({
      reference: withdrawals.reference, amount: withdrawals.netAmount,
      currency: withdrawals.currencyCode, status: withdrawals.status, date: withdrawals.createdAt,
    }).from(withdrawals).where(eq(withdrawals.userId, userId)).orderBy(desc(withdrawals.createdAt)).limit(limit),
  ]);

  const feed: ActivityItem[] = [
    ...sells.map((s) => ({ kind: "sell" as const, title: `Sold ${s.brandName}`, ...s })),
    ...buys.map((b) => ({ kind: "buy" as const, title: `Bought ${b.brandName}`, ...b })),
    ...deps.map((d) => ({ kind: "deposit" as const, title: "Wallet deposit", brandName: null, brandColor: null, brandText: null, brandImageUrl: null, ...d })),
    ...wds.map((w) => ({ kind: "withdrawal" as const, title: "Withdrawal", brandName: null, brandColor: null, brandText: null, brandImageUrl: null, ...w })),
  ];
  return feed.sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, limit);
}

export async function getDashboardStats(userId: string) {
  const [sellAgg] = await db.execute(sql`
    SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE status IN ('approved','completed'))::int AS successful,
      COUNT(*) FILTER (WHERE status IN ('submitted','under_review','verification','awaiting_info'))::int AS pending,
      COALESCE(SUM(payout_amount) FILTER (WHERE status IN ('approved','completed')),0)::text AS volume
    FROM sell_orders WHERE user_id = ${userId}
  `).then((r) => r.rows as { total: number; successful: number; pending: number; volume: string }[]);
  const [buyAgg] = await db.execute(sql`
    SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE status = 'fulfilled')::int AS successful
    FROM buy_orders WHERE user_id = ${userId}
  `).then((r) => r.rows as { total: number; successful: number }[]);
  const [refAgg] = await db.execute(sql`
    SELECT COALESCE(SUM(amount),0)::text AS total, COUNT(*)::int AS count
    FROM referral_rewards WHERE referrer_id = ${userId} AND status = 'credited'
  `).then((r) => r.rows as { total: string; count: number }[]);
  return {
    totalTx: (sellAgg?.total ?? 0) + (buyAgg?.total ?? 0),
    successfulTrades: (sellAgg?.successful ?? 0) + (buyAgg?.successful ?? 0),
    pendingTrades: sellAgg?.pending ?? 0,
    soldCount: sellAgg?.total ?? 0,
    boughtCount: buyAgg?.total ?? 0,
    sellVolume: sellAgg?.volume ?? "0",
    referralEarnings: refAgg?.total ?? "0",
    referralCount: refAgg?.count ?? 0,
  };
}

export async function getQuickRates(limit = 6) {
  const rows = await db.execute(sql`
    SELECT DISTINCT ON (r.brand_id)
      r.brand_id AS "brandId", b.name, b.color, b.text_color AS "textColor", b.image_url AS "imageUrl",
      r.sell_rate::float AS "sellRate", r.currency_code AS "currency"
    FROM gift_card_rates r
    JOIN gift_card_brands b ON b.id = r.brand_id
    WHERE r.active = true AND b.active = true
    ORDER BY r.brand_id, r.updated_at DESC
    LIMIT ${limit * 2}
  `);
  const movements = await db.execute(sql`
    SELECT DISTINCT ON (brand_id) brand_id AS "brandId",
      prev_sell_rate::float AS prev, new_sell_rate::float AS next
    FROM gift_card_rate_histories
    WHERE prev_sell_rate IS NOT NULL
    ORDER BY brand_id, created_at DESC
  `);
  const mv = new Map((movements.rows as { brandId: string; prev: number; next: number }[]).map((m) => [m.brandId, m]));
  return (rows.rows as { brandId: string; name: string; color: string; textColor: string; imageUrl: string | null; sellRate: number; currency: string }[])
    .slice(0, limit)
    .map((r) => {
      const m = mv.get(r.brandId);
      const delta = m ? ((m.next - m.prev) / m.prev) * 100 : 0;
      return { ...r, movement: delta };
    });
}

export async function getRateTable() {
  return db.select({
    id: giftCardRates.id,
    brandId: giftCardRates.brandId,
    brandName: giftCardBrands.name,
    brandColor: giftCardBrands.color,
    brandText: giftCardBrands.textColor,
    brandImageUrl: giftCardBrands.imageUrl,
    countryId: giftCardRates.countryId,
    countryName: countries.name,
    iso2: countries.iso2,
    format: giftCardRates.format,
    currencyCode: giftCardRates.currencyCode,
    minAmount: giftCardRates.minAmount,
    maxAmount: giftCardRates.maxAmount,
    sellRate: giftCardRates.sellRate,
    buyRate: giftCardRates.buyRate,
    updatedAt: giftCardRates.updatedAt,
  }).from(giftCardRates)
    .innerJoin(giftCardBrands, eq(giftCardBrands.id, giftCardRates.brandId))
    .innerJoin(countries, eq(countries.id, giftCardRates.countryId))
    .where(and(eq(giftCardRates.active, true), eq(giftCardBrands.active, true)))
    .orderBy(asc(giftCardBrands.name));
}
