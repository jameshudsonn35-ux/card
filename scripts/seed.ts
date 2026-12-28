/* CardNova database seeder — idempotent, demo data clearly marked. */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq, and, sql } from "drizzle-orm";
import { db } from "../src/db";
import {
  countries, currencies, exchangeRates, giftCardCategories, giftCardBrands,
  giftCardBrandCountries, giftCardRates, giftCardRateHistories, giftCardInventory,
  users, referralCodes, notificationPreferences, siteSettings, websitePages,
  faqs, testimonials, blogPosts, emailTemplates,
} from "../src/db/schema";
import { encrypt, makeReferralCode } from "../src/lib/core";
import { creditWallet } from "../src/lib/fin";
import { countryRows } from "./seed-data/countries";
import { currencyRows } from "./seed-data/currencies";
import { getSeededBrandImageUrl } from "./seed-data/brand-images";

const NOW = new Date();

async function main() {
  console.log("Seeding CardNova…");

  // ---------- Currencies ----------
  for (const c of currencyRows) {
    await db.insert(currencies).values({ ...c, decimals: c.decimals ?? 2 }).onConflictDoNothing();
  }

  // ---------- Countries ----------
  for (const c of countryRows) {
    await db.insert(countries).values(c).onConflictDoNothing();
  }
  const countryMap = new Map(
    (await db.select().from(countries)).map((c) => [c.iso2, c]),
  );

  // ---------- FX reference rates (USD base; refreshed from Frankfurter) ----------
  const fxSeed: Record<string, number> = {
    NGN: 1520, GHS: 14.8, KES: 129, ZAR: 18.1, UGX: 3680, TZS: 2480,
    RWF: 1340, GBP: 0.79, EUR: 0.92, CAD: 1.36, AUD: 1.52,
  };
  for (const [target, rate] of Object.entries(fxSeed)) {
    await db.insert(exchangeRates).values({
      baseCurrency: "USD", targetCurrency: target, rate: String(rate), source: "seed",
    }).onConflictDoNothing();
  }

  // ---------- Categories & Brands ----------
  const catalog: {
    category: string; slug: string; description: string; color: string;
    brands: { name: string; color: string; text?: string; countries: { iso: string; denoms: number[] }[] }[];
  }[] = [
    {
      category: "Technology & Digital", slug: "technology-digital", color: "#3B6D8C",
      description: "App stores, software and digital subscriptions.",
      brands: [
        { name: "Apple", color: "#000000", countries: [{ iso: "US", denoms: [10, 25, 50, 100, 200] }, { iso: "GB", denoms: [10, 25, 50, 100] }, { iso: "CA", denoms: [25, 50, 100] }] },
        { name: "Google Play", color: "#34A853", countries: [{ iso: "US", denoms: [10, 25, 50, 100] }, { iso: "GB", denoms: [10, 25, 50] }] },
        { name: "Microsoft", color: "#0078D4", countries: [{ iso: "US", denoms: [15, 25, 50, 100] }] },
      ],
    },
    {
      category: "Gaming", slug: "gaming", color: "#5B3BA8",
      description: "Top up your favourite games and platforms.",
      brands: [
        { name: "Steam", color: "#1B2838", countries: [{ iso: "US", denoms: [10, 20, 50, 100] }, { iso: "GB", denoms: [10, 20, 50] }] },
        { name: "PlayStation", color: "#0070D1", countries: [{ iso: "US", denoms: [10, 25, 50, 100] }] },
        { name: "Xbox", color: "#107C10", countries: [{ iso: "US", denoms: [15, 25, 50, 100] }] },
        { name: "Razer Gold", color: "#44D62A", text: "#191916", countries: [{ iso: "US", denoms: [10, 25, 50, 100] }] },
        { name: "Roblox", color: "#E2231A", countries: [{ iso: "US", denoms: [10, 25, 50] }] },
        { name: "Nintendo", color: "#E60012", countries: [{ iso: "US", denoms: [10, 20, 35, 50] }] },
      ],
    },
    {
      category: "Shopping & Retail", slug: "shopping-retail", color: "#B96A2B",
      description: "Everyday shopping at the biggest retailers.",
      brands: [
        { name: "Amazon", color: "#FF9900", text: "#191916", countries: [{ iso: "US", denoms: [10, 25, 50, 100, 250] }, { iso: "GB", denoms: [10, 25, 50, 100] }, { iso: "CA", denoms: [25, 50, 100] }, { iso: "DE", denoms: [25, 50, 100] }] },
        { name: "Walmart", color: "#0071CE", countries: [{ iso: "US", denoms: [25, 50, 100, 200] }] },
        { name: "Target", color: "#CC0000", countries: [{ iso: "US", denoms: [25, 50, 100] }] },
        { name: "eBay", color: "#E53238", countries: [{ iso: "US", denoms: [25, 50, 100] }] },
        { name: "Best Buy", color: "#FFE000", text: "#191916", countries: [{ iso: "US", denoms: [25, 50, 100] }] },
      ],
    },
    {
      category: "Fashion & Lifestyle", slug: "fashion-lifestyle", color: "#8C3B5E",
      description: "Style, sneakers and everything lifestyle.",
      brands: [
        { name: "Nike", color: "#111111", countries: [{ iso: "US", denoms: [25, 50, 100] }, { iso: "GB", denoms: [25, 50] }] },
        { name: "Adidas", color: "#0E0E0E", countries: [{ iso: "US", denoms: [25, 50, 100] }] },
        { name: "Foot Locker", color: "#E31837", countries: [{ iso: "US", denoms: [25, 50, 100] }] },
        { name: "Nordstrom", color: "#191916", countries: [{ iso: "US", denoms: [50, 100] }] },
      ],
    },
    {
      category: "Beauty", slug: "beauty", color: "#C2588A",
      description: "Beauty and self-care essentials.",
      brands: [
        { name: "Sephora", color: "#191916", countries: [{ iso: "US", denoms: [25, 50, 100] }, { iso: "CA", denoms: [25, 50] }] },
        { name: "Ulta Beauty", color: "#E8572A", countries: [{ iso: "US", denoms: [25, 50, 100] }] },
      ],
    },
    {
      category: "Prepaid & Financial", slug: "prepaid-financial", color: "#2B6B8C",
      description: "Spend anywhere with prepaid cards.",
      brands: [
        { name: "Visa", color: "#1A1F71", countries: [{ iso: "US", denoms: [25, 50, 100, 200] }] },
        { name: "Mastercard", color: "#EB001B", countries: [{ iso: "US", denoms: [25, 50, 100, 200] }] },
        { name: "American Express", color: "#2E77BC", countries: [{ iso: "US", denoms: [25, 50, 100] }] },
        { name: "Vanilla", color: "#7A3E9D", countries: [{ iso: "US", denoms: [25, 50, 100] }] },
      ],
    },
    {
      category: "Entertainment", slug: "entertainment", color: "#8C2B2B",
      description: "Streaming and entertainment subscriptions.",
      brands: [
        { name: "Netflix", color: "#E50914", countries: [{ iso: "US", denoms: [15, 30, 60] }, { iso: "GB", denoms: [15, 25, 50] }] },
        { name: "Spotify", color: "#1DB954", text: "#191916", countries: [{ iso: "US", denoms: [10, 30, 60] }] },
        { name: "Hulu", color: "#1CE783", text: "#191916", countries: [{ iso: "US", denoms: [25, 50, 100] }] },
        { name: "Twitch", color: "#9146FF", countries: [{ iso: "US", denoms: [15, 25, 50, 100] }] },
      ],
    },
    {
      category: "Food & Delivery", slug: "food-delivery", color: "#D85B32",
      description: "Gift cards for meals, coffee and food delivery.",
      brands: [
        { name: "DoorDash", color: "#FF3008", countries: [{ iso: "US", denoms: [15, 25, 50, 100] }] },
        { name: "Uber Eats", color: "#06C167", countries: [{ iso: "US", denoms: [25, 50, 100] }] },
        { name: "Starbucks", color: "#00704A", countries: [{ iso: "US", denoms: [10, 25, 50, 100] }] },
      ],
    },
    {
      category: "Home & Hardware", slug: "home-hardware", color: "#52765B",
      description: "Home improvement and hardware store gift cards.",
      brands: [
        { name: "Home Depot", color: "#F96302", countries: [{ iso: "US", denoms: [25, 50, 100, 200] }] },
        { name: "Lowe's", color: "#004990", countries: [{ iso: "US", denoms: [25, 50, 100] }] },
      ],
    },
    {
      category: "Travel", slug: "travel", color: "#39769A",
      description: "Gift cards for travel stays and experiences.",
      brands: [
        { name: "Airbnb", color: "#FF5A5F", countries: [{ iso: "US", denoms: [25, 50, 100, 200] }] },
      ],
    },
  ];

  const sellRateFor = (name: string) => {
    const map: Record<string, number> = {
      Apple: 0.84, "Google Play": 0.78, Microsoft: 0.74, Steam: 0.8, PlayStation: 0.79,
      Xbox: 0.77, "Razer Gold": 0.75, Roblox: 0.72, Nintendo: 0.74, Amazon: 0.87,
      Walmart: 0.82, Target: 0.8, eBay: 0.76, "Best Buy": 0.78, Nike: 0.77, Adidas: 0.74,
      "Foot Locker": 0.73, Nordstrom: 0.72, Sephora: 0.75, "Ulta Beauty": 0.72,
      Visa: 0.88, Mastercard: 0.87, "American Express": 0.82, Vanilla: 0.85,
      Netflix: 0.7, Spotify: 0.68,
    };
    return map[name] ?? 0.72;
  };

  for (const [ci, cat] of catalog.entries()) {
    await db.insert(giftCardCategories).values({
      name: cat.category, slug: cat.slug, description: cat.description, color: cat.color, displayOrder: ci,
    }).onConflictDoNothing();
    const [catRow] = await db.select().from(giftCardCategories).where(eq(giftCardCategories.slug, cat.slug)).limit(1);

    for (const [bi, b] of cat.brands.entries()) {
      const slug = b.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      await db.insert(giftCardBrands).values({
        categoryId: catRow.id, name: b.name, slug, color: b.color,
        textColor: b.text ?? "#FFFFFF",
        imageUrl: getSeededBrandImageUrl(b.name),
        description: `${b.name} gift cards — buy instantly or sell at competitive rates.`,
        displayOrder: bi,
      }).onConflictDoUpdate({
        target: giftCardBrands.slug,
        set: { imageUrl: sql`COALESCE(${giftCardBrands.imageUrl}, excluded.image_url)` },
      });
      const [brand] = await db.select().from(giftCardBrands).where(eq(giftCardBrands.slug, slug)).limit(1);

      for (const bc of b.countries) {
        const country = countryMap.get(bc.iso);
        if (!country) continue;
        await db.insert(giftCardBrandCountries).values({
          brandId: brand.id, countryId: country.id, denominations: bc.denoms,
        }).onConflictDoNothing();

        // Demo trading rates (clearly replaceable by admins)
        const sell = sellRateFor(b.name);
        for (const format of ["ecode", "physical"] as const) {
          const sellAdj = format === "physical" ? sell - 0.03 : sell;
          const buyAdj = format === "physical" ? 1.06 : 1.04;
          const [existing] = await db.select({ id: giftCardRates.id }).from(giftCardRates).where(
            and(
              eq(giftCardRates.brandId, brand.id),
              eq(giftCardRates.countryId, country.id),
              eq(giftCardRates.format, format),
            ),
          ).limit(1);
          if (!existing) {
            const min = String(Math.min(...bc.denoms));
            const max = String(Math.max(...bc.denoms) * 2);
            const [rate] = await db.insert(giftCardRates).values({
              brandId: brand.id, countryId: country.id, format,
              currencyCode: country.defaultCurrency,
              minAmount: min, maxAmount: max,
              sellRate: sellAdj.toFixed(4), buyRate: buyAdj.toFixed(4),
              flatFee: "0",
            }).returning({ id: giftCardRates.id });
            await db.insert(giftCardRateHistories).values({
              rateId: rate.id, brandId: brand.id, countryId: country.id, format,
              prevSellRate: null, newSellRate: sellAdj.toFixed(4),
              prevBuyRate: null, newBuyRate: buyAdj.toFixed(4),
              reason: "Initial seeded demo rate",
            });
          }
        }
      }
    }
  }

  // ---------- Demo inventory (clearly marked seed data) ----------
  const invSeed: { brand: string; iso: string; denoms: number[]; per: number }[] = [
    { brand: "Amazon", iso: "US", denoms: [10, 25, 50, 100], per: 3 },
    { brand: "Steam", iso: "US", denoms: [10, 20, 50], per: 2 },
    { brand: "Apple", iso: "US", denoms: [25, 50], per: 2 },
    { brand: "Google Play", iso: "US", denoms: [10, 25], per: 2 },
    { brand: "Netflix", iso: "US", denoms: [15, 30], per: 2 },
    { brand: "Spotify", iso: "US", denoms: [10, 30], per: 2 },
    { brand: "PlayStation", iso: "US", denoms: [25, 50], per: 1 },
  ];
  const us = countryMap.get("US")!;
  for (const s of invSeed) {
    const [brand] = await db.select().from(giftCardBrands).where(eq(giftCardBrands.slug, s.brand.toLowerCase().replace(/[^a-z0-9]+/g, "-"))).limit(1);
    if (!brand) continue;
    for (const d of s.denoms) {
      for (let i = 0; i < s.per; i++) {
        const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
        const code = `DEMO-${s.brand.slice(0, 4).toUpperCase()}-${d}-${rand}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        // Only seed if below target count
        const count = await db.select({ id: giftCardInventory.id }).from(giftCardInventory)
          .where(and(eq(giftCardInventory.brandId, brand.id), eq(giftCardInventory.denomination, String(d)))).limit(s.per + 1);
        if (count.length < s.per) {
          await db.insert(giftCardInventory).values({
            brandId: brand.id, countryId: us.id, denomination: String(d),
            currencyCode: "USD", codeEncrypted: encrypt(code),
            pinEncrypted: encrypt(String(Math.floor(1000 + Math.random() * 9000))),
            source: "seed_demo",
          });
        }
      }
    }
  }

  // ---------- Site settings ----------
  const settings: { key: string; value: string; group: string }[] = [
    { key: "platform_name", value: "CardNova", group: "general" },
    { key: "support_email", value: "support@cardnova.app", group: "general" },
    { key: "contact_phone", value: "+234 700 000 0000", group: "general" },
    { key: "default_currency", value: "NGN", group: "general" },
    { key: "maintenance_mode", value: "false", group: "general" },
    { key: "hero_heading", value: "Your Gift Cards. Your Money. Your Freedom.", group: "homepage" },
    { key: "hero_subtext", value: "Buy and sell gift cards with confidence. Enjoy competitive rates, secure transactions, fast payments, and a seamless trading experience.", group: "homepage" },
    { key: "announcement", value: "", group: "homepage" },
    { key: "min_deposit", value: "1000", group: "financial" },
    { key: "max_deposit", value: "5000000", group: "financial" },
    { key: "min_withdrawal", value: "2000", group: "financial" },
    { key: "withdrawal_fee_flat", value: "100", group: "financial" },
    { key: "withdrawal_fee_percent", value: "0", group: "financial" },
    { key: "buy_enabled", value: "true", group: "trading" },
    { key: "sell_enabled", value: "true", group: "trading" },
    { key: "referral_min_qualifying", value: "5000", group: "referral" },
    { key: "referral_reward_flat", value: "500", group: "referral" },
    { key: "referral_reward_percent", value: "1", group: "referral" },
    { key: "referral_reward_cap", value: "5000", group: "referral" },
    { key: "payment_provider_active", value: "manual", group: "payments" },
    { key: "payment_nowpayments_status", value: "inactive", group: "payments" },
    { key: "payment_nowpayments_min_amount", value: "1000", group: "payments" },
    { key: "payment_nowpayments_max_amount", value: "5000000", group: "payments" },
    { key: "payment_nowpayments_currencies", value: "USD,EUR,GBP", group: "payments" },
    { key: "payment_flutterwave_status", value: "inactive", group: "payments" },
    { key: "payment_flutterwave_min_amount", value: "1000", group: "payments" },
    { key: "payment_flutterwave_max_amount", value: "5000000", group: "payments" },
    { key: "payment_flutterwave_currencies", value: "NGN,GHS,KES,ZAR", group: "payments" },
    { key: "payment_monnify_status", value: "inactive", group: "payments" },
    { key: "payment_monnify_min_amount", value: "1000", group: "payments" },
    { key: "payment_monnify_max_amount", value: "5000000", group: "payments" },
    { key: "payment_monnify_currencies", value: "NGN", group: "payments" },
  ];
  for (const s of settings) {
    await db.insert(siteSettings).values(s).onConflictDoNothing();
  }

  // ---------- CMS pages ----------
  const pages = [
    {
      slug: "terms", title: "Terms & Conditions",
      body: `These Terms & Conditions govern your use of CardNova.\n\n1. SERVICES\nCardNova provides a marketplace for buying and selling supported gift cards. We act as a trading platform and verification agent.\n\n2. ACCOUNTS\nYou must provide accurate registration information and keep your credentials confidential. You are responsible for all activity on your account.\n\n3. SELLING GIFT CARDS\nSubmitted cards are verified before payout. Payouts are only made for valid, unused cards. Fraudulent submissions result in account suspension and may be reported to authorities.\n\n4. BUYING GIFT CARDS\nPurchased cards are delivered to your account after confirmed payment. Codes must be redeemed promptly; we are not responsible for cards redeemed outside your control.\n\n5. PAYMENTS & WITHDRAWALS\nWallet balances can be withdrawn to verified bank accounts. Processing times depend on banking rails and review outcomes.\n\n6. PROHIBITED CONDUCT\nYou may not trade stolen or fraudulently obtained cards, create multiple accounts, abuse the referral programme, or interfere with platform security.\n\n7. LIMITATION OF LIABILITY\nThe platform is provided "as is". To the maximum extent permitted by law, CardNova's liability is limited to the value of the disputed transaction.\n\n8. CHANGES\nWe may update these terms; material changes will be announced on the platform.`,
    },
    {
      slug: "privacy", title: "Privacy Policy",
      body: `CardNova respects your privacy.\n\n1. DATA WE COLLECT\nAccount information (name, email, phone, country), transaction records, verification materials (gift card images), device and usage data.\n\n2. HOW WE USE DATA\nTo provide trading services, verify transactions, prevent fraud, meet legal obligations, and improve the platform.\n\n3. SHARING\nWe do not sell personal data. We share data only with payment processors, verification partners, and regulators where required.\n\n4. SECURITY\nSensitive gift card codes are encrypted at rest. Access is restricted, logged and audited.\n\n5. YOUR RIGHTS\nYou may request access, correction or deletion of your personal data subject to legal retention requirements.\n\n6. RETENTION\nFinancial records are retained as required by applicable law.`,
    },
    {
      slug: "refund-policy", title: "Refund Policy",
      body: `Refunds on CardNova are handled case by case.\n\n1. GIFT CARD PURCHASES\nDelivered gift card codes are non-refundable once revealed, except where the delivered code is invalid on arrival — such cases are fully refunded to your wallet after verification.\n\n2. SELLING TRADES\nRejected trades are returned with reasons. Approved trades are final once your wallet is credited.\n\n3. DEPOSITS\nDuplicate or erroneous deposits are reversed after reconciliation.\n\n4. WITHDRAWALS\nFailed payouts are automatically reversed to your wallet balance.\n\nTo request a review, open a support ticket with your transaction reference.`,
    },
    {
      slug: "aml-policy", title: "AML & Fraud Prevention Policy",
      body: `CardNova maintains a strict anti-money-laundering programme.\n\n1. CUSTOMER DUE DILIGENCE\nWe verify accounts, monitor transaction patterns, and may request additional documentation for higher-risk activity.\n\n2. MONITORING\nTransactions are screened for structuring, duplicate submissions, velocity anomalies and other red flags.\n\n3. REPORTING\nSuspicious activity is escalated and reported to relevant authorities where required by law.\n\n4. PROHIBITED ACTIVITY\nTrading of stolen cards, money laundering, terrorist financing and account farming are strictly prohibited and lead to immediate suspension.\n\n5. RECORD KEEPING\nWe retain transaction and verification records as required by applicable regulations.`,
    },
    {
      slug: "about", title: "About CardNova",
      body: `CardNova is a premium gift card trading platform built for Africa and the world.\n\nWe started with a simple observation: gift cards are valuable, but turning them into money — or buying them at fair prices — is often slow, risky and opaque. CardNova fixes that with transparent rates, verified trades and fast payouts.\n\nWHAT WE BELIEVE\nTransparency: live, database-driven rates with no hidden spreads.\nSecurity: encrypted card data, audited access, and bank-grade account protection.\nSpeed: most trades are verified and paid within minutes.\n\nWHERE WE OPERATE\nWe support customers across Nigeria, Ghana, Kenya, South Africa, Uganda, Tanzania and Rwanda, trading international gift cards from the US, UK, Canada and Europe with local currency payouts.`,
    },
    {
      slug: "contact", title: "Contact Us",
      body: `We are here to help.\n\nSUPPORT\nEmail: support@cardnova.app\nHours: Monday – Saturday, 8:00 – 22:00 (WAT)\n\nIN-APP\nOpen a support ticket from your dashboard for the fastest response — include your transaction reference where relevant.\n\nBUSINESS\nFor partnerships and volume trading, email partners@cardnova.app.`,
    },
  ];
  for (const p of pages) {
    await db.insert(websitePages).values({ ...p, status: "published" }).onConflictDoNothing();
  }

  // ---------- FAQs ----------
  const faqRows = [
    ["Getting started", "How do I sell my gift card?", "Create an account, open Sell from your dashboard, select the brand, country and card type, enter the balance, upload the card image and submit. We verify the card and credit your wallet."],
    ["Getting started", "How long does verification take?", "Most cards are verified within 5–30 minutes. Physical cards or high-value trades may take longer during review hours."],
    ["Rates", "How are selling rates calculated?", "Rates are set per brand, country, card format and denomination range. The rate you see at submission is locked to your trade."],
    ["Rates", "Why did the rate change after I calculated?", "Rates update with market conditions. Your trade uses the rate snapshot taken when you submit — you will always see the exact payout before confirming."],
    ["Payments", "How do I withdraw my money?", "Add a bank account under Withdrawals, enter an amount and confirm. Funds are reserved instantly and paid after review, typically within hours."],
    ["Payments", "Which payment methods can I use to deposit?", "Bank transfer (confirmed by our finance team) and card payments where enabled."],
    ["Security", "Is my gift card code safe?", "Yes. Codes are encrypted at rest, masked in interfaces, and only accessible to authorized verification staff. Every access is logged."],
    ["Referrals", "How does the referral programme work?", "Share your referral code. When someone registers with it and completes a qualifying trade, you earn a reward paid to your wallet."],
  ];
  for (const [i, [category, question, answer]] of faqRows.entries()) {
    await db.insert(faqs).values({ category, question, answer, displayOrder: i }).onConflictDoNothing();
  }

  // ---------- Testimonials (demo content, admin-manageable) ----------
  const testimonialRows = [
    { name: "Adaeze O.", countryIso2: "NG", rating: 5, featured: true, body: "Sold a $100 Apple card and the money hit my wallet before I finished my coffee. The rate was better than three other platforms I compared." },
    { name: "Kwame A.", countryIso2: "GH", rating: 5, featured: true, body: "Clean interface, honest rates, and support actually responds. My withdrawal to my Ghanaian bank account arrived the same day." },
    { name: "Wanjiru K.", countryIso2: "KE", rating: 4, featured: true, body: "I buy Steam cards here every month. Instant delivery and the price is always fair. Would love more denominations in KES." },
    { name: "Tunde B.", countryIso2: "NG", rating: 5, featured: false, body: "The verification process is thorough which gave me confidence. Rejected one blurry upload with a clear reason — fair enough." },
    { name: "Zanele M.", countryIso2: "ZA", rating: 5, featured: false, body: "Transparent pricing with no surprise fees. I can see exactly what I will receive before I submit. That is rare." },
    { name: "Brian O.", countryIso2: "UG", rating: 4, featured: false, body: "The referral bonus is a nice touch. Invited my friends and earned rewards when they traded." },
  ];
  for (const t of testimonialRows) {
    await db.insert(testimonials).values({ ...t, approved: true }).onConflictDoNothing();
  }

  // ---------- Blog ----------
  await db.execute(sql`ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS cover_image_url varchar(500)`);
  await db.execute(sql`
    UPDATE blog_posts
    SET cover_image_url = CASE slug
      WHEN 'how-to-get-the-best-rates' THEN ${"https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1600&q=85"}
      WHEN 'spotting-gift-card-scams' THEN ${"https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1600&q=85"}
      WHEN 'introducing-instant-delivery' THEN ${"https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=1600&q=85"}
      ELSE ${"https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1600&q=85"}
    END
    WHERE cover_image_url IS NULL OR cover_image_url = ''
  `);
  await db.execute(sql`ALTER TABLE blog_posts ALTER COLUMN cover_image_url SET NOT NULL`);
  await db.execute(sql`ALTER TABLE blog_posts DROP COLUMN IF EXISTS cover_color`);

  const posts = [
    {
      slug: "how-to-get-the-best-rates", title: "How to Get the Best Rates for Your Gift Cards",
      excerpt: "Small choices — card format, denomination and timing — can change your payout by several percent.",
      coverImageUrl: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1600&q=85",
      body: "Not all gift cards trade at the same rate. Here is how to maximize your payout.\n\n1. PREFER E-CODES WHERE POSSIBLE\nE-codes verify faster and often attract slightly better rates than physical cards.\n\n2. MID-RANGE DENOMINATIONS MOVE FASTEST\nCards between $25 and $100 have the deepest demand, which supports stronger rates.\n\n3. KEEP YOUR RECEIPT\nProof of purchase speeds up verification and protects you if questions arise.\n\n4. CHECK THE RATE PAGE BEFORE YOU TRADE\nRates move with market conditions. The rate shown when you submit is the rate you get — locked to your trade.\n\n5. AVOID PEAK PANIC SELLING\nAfter major holidays, supply spikes can soften rates for a few days.",
    },
    {
      slug: "spotting-gift-card-scams", title: "Five Gift Card Scams and How to Avoid Them",
      excerpt: "Gift card fraud is rising. Learn the patterns scammers use so you never become a victim.",
      coverImageUrl: "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1600&q=85",
      body: "Gift cards are a target for fraudsters. Protect yourself with these rules.\n\n1. NO LEGITIMATE BUSINESS DEMANDS GIFT CARD PAYMENT\nTax agencies, banks and utilities never request payment in gift cards.\n\n2. NEVER SHARE CODES OVER THE PHONE\nOnce someone has your code, the money is gone.\n\n3. BUY FROM VERIFIED PLATFORMS ONLY\nMarketplaces with verification — like CardNova — check cards before paying out.\n\n4. INSPECT PHYSICAL CARDS\nCheck for scratched panels or tampered packaging before purchase.\n\n5. REPORT SUSPICIOUS ACTIVITY\nIf someone pressures you to buy gift cards, report it. You could save someone else.",
    },
    {
      slug: "introducing-instant-delivery", title: "Introducing Instant Delivery for Popular Brands",
      excerpt: "Amazon, Steam, Apple and more now deliver codes to your account the moment your payment clears.",
      coverImageUrl: "https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=1600&q=85",
      body: "We have upgraded our buying experience.\n\nINSTANT DELIVERY\nWhen you purchase from available inventory, your code is reserved at checkout and delivered to your account immediately after payment — no waiting.\n\nHOW IT WORKS\nYour wallet is debited in a single atomic operation together with inventory reservation, so a code can never be sold twice.\n\nSECURE REVEAL\nCodes remain encrypted until you choose to reveal them, and every reveal is recorded for your protection.\n\nMore brands and denominations are being added every week.",
    },
  ];
  for (const p of posts) {
    await db.insert(blogPosts).values({ ...p, published: true, publishedAt: NOW }).onConflictDoUpdate({
      target: blogPosts.slug,
      set: { coverImageUrl: sql`excluded.cover_image_url` },
    });
  }

  // ---------- Email templates ----------
  const detailRows = (rows: [string, string][]) => rows.map(([label, value]) => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #E6DFD2;color:#77736B;font-size:12px;">${label}</td>
      <td align="right" style="padding:10px 0;border-bottom:1px solid #E6DFD2;color:#191916;font-size:13px;font-weight:bold;">${value}</td>
    </tr>`).join("");
  const emailBody = (title: string, intro: string, rows: [string, string][], notice: string) => `
    <p style="margin:0 0 16px;color:#191916;font-size:14px;">Hi {{user_name}},</p>
    <p style="margin:0 0 24px;color:#3D3B34;font-size:14px;line-height:1.65;">${intro}</p>
    <div style="border:1px solid #E6DFD2;border-radius:16px;background:#FFFFFF;padding:20px 22px;">
      <p style="margin:0 0 8px;color:#191916;font-size:18px;font-weight:bold;">${title}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${detailRows(rows)}</table>
    </div>
    <div style="margin-top:20px;border-left:4px solid #FF5833;background:#FFF4F0;border-radius:10px;padding:14px 16px;color:#3D3B34;font-size:12px;line-height:1.6;">
      ${notice}
    </div>`;
  const otpBody = (title: string, intro: string, notice: string) => `
    <p style="margin:0 0 16px;color:#191916;font-size:14px;">Hi {{user_name}},</p>
    <p style="margin:0 0 24px;color:#3D3B34;font-size:14px;line-height:1.65;">${intro}</p>
    <div style="border:1px solid #E6DFD2;border-radius:16px;background:#FFFFFF;padding:24px;text-align:center;">
      <p style="margin:0 0 10px;color:#77736B;font-size:11px;font-weight:bold;letter-spacing:1.4px;text-transform:uppercase;">${title}</p>
      <div style="font-size:32px;font-weight:bold;letter-spacing:7px;color:#191916;">{{otp_code}}</div>
      <p style="margin:12px 0 0;color:#77736B;font-size:12px;">This code expires in 10 minutes.</p>
    </div>
    <div style="margin-top:20px;border-left:4px solid #FF5833;background:#FFF4F0;border-radius:10px;padding:14px 16px;color:#3D3B34;font-size:12px;line-height:1.6;">
      ${notice}
    </div>`;

  const tpl = (slug: string, name: string, subject: string, body: string) =>
    db.insert(emailTemplates).values({ slug, name, subject, htmlBody: body }).onConflictDoUpdate({
      target: emailTemplates.slug,
      set: {
        name: sql`excluded.name`,
        subject: sql`excluded.subject`,
        htmlBody: sql`excluded.html_body`,
        updatedAt: NOW,
      },
    });
  await tpl("welcome", "Welcome & verification", "Welcome to CardNova — verify your account", otpBody("Verification code", "Welcome to CardNova. Use the code below to verify your account.", "Never share this code with anyone. CardNova staff will never ask for it."));
  await tpl("password_reset", "Password reset", "Your CardNova password reset code", otpBody("Password reset code", "We received a request to reset your password.", "If you did not request this, you can ignore this email. Your password will not change."));
  await tpl("sell_submitted", "Trade submitted", "Trade {{transaction_reference}} received", emailBody("Trade submitted", "Your gift card trade is now awaiting verification.", [["Reference", "{{transaction_reference}}"], ["Status", "Awaiting verification"]], "We will notify you when the verification team completes its review."));
  await tpl("sell_approved", "Trade approved", "Trade {{transaction_reference}} approved", emailBody("Trade approved", "Good news — your trade was approved.", [["Reference", "{{transaction_reference}}"], ["Amount credited", "{{amount}}"], ["Status", "Approved"]], "The amount has been credited to your CardNova wallet."));
  await tpl("sell_rejected", "Trade rejected", "Trade {{transaction_reference}} rejected", emailBody("Trade rejected", "Your trade could not be approved.", [["Reference", "{{transaction_reference}}"], ["Reason", "{{message}}"]], "You can open a support ticket if you believe this decision is incorrect."));
  await tpl("sell_info_requested", "More info required", "Action needed on trade {{transaction_reference}}", emailBody("Additional information required", "The verification team needs more details before continuing.", [["Reference", "{{transaction_reference}}"], ["Requested action", "{{message}}"]], "Sign in to your account and respond from the trade details page."));
  await tpl("buy_completed", "Purchase delivered", "Your gift card {{transaction_reference}} is ready", emailBody("Gift card delivered", "Your purchase has been completed and your code is ready.", [["Reference", "{{transaction_reference}}"], ["Gift card", "{{gift_card_name}}"], ["Status", "Delivered"]], "Sign in to reveal your code securely. Never share it with anyone."));
  await tpl("deposit_confirmed", "Deposit confirmed", "Deposit {{transaction_reference}} confirmed", emailBody("Deposit confirmed", "Your deposit has been credited to your wallet.", [["Reference", "{{transaction_reference}}"], ["Amount", "{{amount}}"], ["Status", "Confirmed"]], "You can now use your wallet balance for trades."));
  await tpl("withdrawal_submitted", "Withdrawal received", "Withdrawal {{transaction_reference}} received", emailBody("Withdrawal received", "Your withdrawal request is under review.", [["Reference", "{{transaction_reference}}"], ["Amount", "{{amount}}"], ["Status", "Under review"]], "Funds remain reserved until the withdrawal is completed."));
  await tpl("withdrawal_successful", "Withdrawal paid", "Withdrawal {{transaction_reference}} completed", emailBody("Withdrawal completed", "Your withdrawal has been paid.", [["Reference", "{{transaction_reference}}"], ["Amount", "{{amount}}"], ["Status", "Paid"]], "Bank processing times can vary. Contact support if the funds do not arrive."));
  await tpl("withdrawal_rejected", "Withdrawal declined", "Withdrawal {{transaction_reference}} declined", emailBody("Withdrawal declined", "Your withdrawal request was not approved.", [["Reference", "{{transaction_reference}}"], ["Amount", "{{amount}}"], ["Reason", "{{message}}"]], "Reserved funds have been returned to your wallet."));
  await tpl("referral_reward", "Referral reward", "You earned a referral reward", emailBody("Referral reward earned", "Your referral activity has earned a reward.", [["Reward", "{{amount}}"], ["Status", "Credited"]], "The reward has been added to your CardNova wallet."));
  await tpl("support_reply", "Support reply", "New reply on support ticket {{transaction_reference}}", emailBody("New support reply", "A support agent replied to your ticket.", [["Ticket", "{{transaction_reference}}"], ["Message", "{{message}}"]], "Sign in to review the full conversation and reply."));
  await tpl("security", "Security alert", "Security alert on your CardNova account", emailBody("Security alert", "We detected an account activity that may need your attention.", [["Activity", "{{message}}"], ["Status", "Review required"]], "If this was not you, secure your account immediately and contact support."));

  // ---------- Admin & staff accounts (from env; never reset existing passwords) ----------
  const hash = (pw: string) => bcrypt.hashSync(pw, 12);
  async function ensureUser(opts: {
    name: string; email: string; password: string; role: "super_admin" | "customer" | "finance" | "support" | "verifier";
    countryIso: string;
  }) {
    const [existing] = await db.select().from(users).where(eq(users.email, opts.email)).limit(1);
    if (existing) return existing;
    const country = countryMap.get(opts.countryIso) ?? us;
    const [u] = await db.insert(users).values({
      fullName: opts.name, email: opts.email, passwordHash: hash(opts.password),
      role: opts.role, countryId: country.id, preferredCurrency: country.defaultCurrency,
      emailVerifiedAt: NOW,
    }).returning();
    await db.insert(referralCodes).values({ userId: u.id, code: makeReferralCode(opts.name) }).onConflictDoNothing();
    await db.insert(notificationPreferences).values({ userId: u.id }).onConflictDoNothing();
    return u;
  }

  await ensureUser({
    name: process.env.SEED_ADMIN_NAME ?? "CardNova Admin",
    email: process.env.SEED_ADMIN_EMAIL ?? "admin@cardnova.app",
    password: process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345",
    role: "super_admin", countryIso: "NG",
  });
  const demo = await ensureUser({
    name: process.env.SEED_DEMO_USER_NAME ?? "Demo Customer",
    email: process.env.SEED_DEMO_USER_EMAIL ?? "demo@cardnova.app",
    password: process.env.SEED_DEMO_USER_PASSWORD ?? "Demo@12345",
    role: "customer", countryIso: "NG",
  });
  await ensureUser({ name: "Finance Officer", email: process.env.SEED_FINANCE_EMAIL ?? "finance@cardnova.app", password: process.env.SEED_FINANCE_PASSWORD ?? "Finance@12345", role: "finance", countryIso: "NG" });
  await ensureUser({ name: "Support Agent", email: process.env.SEED_SUPPORT_EMAIL ?? "support@cardnova.app", password: process.env.SEED_SUPPORT_PASSWORD ?? "Support@12345", role: "support", countryIso: "NG" });
  await ensureUser({ name: "Verification Officer", email: process.env.SEED_VERIFIER_EMAIL ?? "verify@cardnova.app", password: process.env.SEED_VERIFIER_PASSWORD ?? "Verify@12345", role: "verifier", countryIso: "NG" });

  // ---------- Demo wallet funding (opening balance, clearly demo) ----------
  const { wallets, ledgerAccounts } = await import("../src/db/schema");
  const [existingWallet] = await db.select().from(wallets)
    .where(and(eq(wallets.userId, demo.id), eq(wallets.currencyCode, "NGN"))).limit(1);
  if (!existingWallet) {
    await db.transaction(async (tx) => {
      await creditWallet(tx, {
        userId: demo.id, currency: "NGN", amount: "500000",
        reference: "OPENING-DEMO", type: "opening_balance",
        memo: "Demo opening balance (seeded test funds)",
        contra: { code: "equity:opening:NGN", name: "Opening balance equity", type: "equity" },
        idempotencyKey: "seed:demo-opening",
      });
    });
  }

  console.log("Seed complete ✔");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
