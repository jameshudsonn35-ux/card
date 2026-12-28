import Link from "next/link";
import {
  ShieldCheck, Zap, Globe2, BadgePercent, Headphones, Lock,
  ArrowRight, TrendingUp, Wallet, Upload, CreditCard, Gift,
  BadgeCheck, CircleDollarSign, ShoppingBag, Layers3, Timer,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getCalculatorData, getCatalog, getPublicFaqs, getPublicStats, getPublishedTestimonials } from "@/lib/data";
import { getSetting } from "@/lib/quotes";
import { RateCalculator } from "@/components/calculator";
import { FaqAccordion, TestimonialCarousel } from "@/components/interactive";
import { cn, DarkPanel, SectionTitle } from "@/components/ui";
import { BrandMark } from "@/components/brand";

function HeroCards({ brands }: { brands: { name: string; color: string; textColor: string; imageUrl: string | null }[] }) {
  const picks = ["Visa", "Apple", "Amazon"]
    .map((n) => brands.find((b) => b.name === n))
    .filter(Boolean) as { name: string; color: string; textColor: string; imageUrl: string | null }[];
  const positions = [
    "left-[31%] top-[26%] rotate-[2deg] w-64 z-20",
    "left-[7%] top-[18%] rotate-[-8deg] w-56 z-10",
    "right-[7%] top-[52%] rotate-[7deg] w-56 z-10 animate-float-slow",
  ];
  return (
    <div className="relative hidden h-105 select-none overflow-hidden rounded-[2rem] border border-cream/10 bg-[linear-gradient(145deg,#191916_0%,#24231d_58%,#191916_100%)] p-4 shadow-lift lg:block" aria-hidden>
      <div className="grain pointer-events-none absolute inset-0 opacity-25" />
      <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/20 blur-3xl" />
      <div className="absolute left-5 top-5 z-30 flex items-center gap-2 rounded-full border border-cream/10 bg-cream/10 px-3 py-1.5 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-cream/60">
        <span className="size-1.5 rounded-full bg-primary" />
        Live marketplace
      </div>
      {picks.slice(0, 5).map((b, i) => (
        <div
          key={b.name}
          className={`absolute ${positions[i % positions.length]} overflow-hidden rounded-2xl border border-white/15 p-5 shadow-pop transition-transform hover:scale-[1.03]`}
          style={{ background: `linear-gradient(135deg, ${b.color}, ${b.color}dd)`, color: b.textColor }}
        >
          <div className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <div className="flex items-start justify-between">
              <span className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
                <BrandMark name={b.name} color={b.color} textColor={b.textColor} imageUrl={b.imageUrl} size="sm" />
                {b.name}
              </span>
              <span className="text-[0.6rem] font-bold uppercase tracking-widest opacity-70">Digital card</span>
            </div>
            <div className="mt-7 flex items-end justify-between">
              <div>
                <p className="text-[0.65rem] font-medium opacity-60">Instant delivery</p>
                <div className="mt-2 h-1.5 w-16 rounded-full bg-current opacity-40" />
              </div>
              <span className="font-display text-xl font-semibold tabular">$100</span>
            </div>
          </div>
        </div>
      ))}
      <div className="absolute bottom-5 left-5 z-30 flex items-center gap-3 rounded-2xl border border-cream/10 bg-cream-light/95 p-3.5 shadow-lift backdrop-blur">
        <span className="grid size-10 place-items-center rounded-xl bg-success-soft text-success"><BadgeCheck className="size-4.5" /></span>
        <div>
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink-muted">Trade verified</p>
          <p className="mt-0.5 text-xs font-semibold text-ink">₦152,000 paid instantly</p>
        </div>
      </div>
      <div className="absolute bottom-5 right-5 z-30 flex items-center gap-3 rounded-2xl border border-cream/10 bg-cream-light/95 p-3.5 shadow-lift backdrop-blur">
        <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><TrendingUp className="size-4.5" /></span>
        <div>
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink-muted">Best rate today</p>
          <p className="mt-0.5 text-xs font-semibold text-ink">Amazon · 87%</p>
        </div>
      </div>
    </div>
  );
}

export default async function HomePage() {
  const [user, calcData, catalog, faqs, testimonials, stats, heroHeading, heroSubtext] = await Promise.all([
    getSessionUser(),
    getCalculatorData(),
    getCatalog(),
    getPublicFaqs(6),
    getPublishedTestimonials(),
    getPublicStats(),
    getSetting("hero_heading", "Your Gift Cards. Your Money. Your Freedom."),
    getSetting("hero_subtext", "Buy and sell gift cards with confidence. Enjoy competitive rates, secure transactions, fast payments, and a seamless trading experience."),
  ]);

  const whyItems = [
    { icon: BadgePercent, title: "Competitive rates", body: "Live, market-driven rates for every brand, country and denomination — what you see is what you get." },
    { icon: ShieldCheck, title: "Secure transactions", body: "Card codes are encrypted at rest, masked in the UI and only accessible to authorized verification staff." },
    { icon: Zap, title: "Fast verification", body: "Most cards are verified and paid within minutes. Track every step from your dashboard." },
    { icon: Wallet, title: "Multiple payment methods", body: "Fund your wallet by bank transfer or card, and withdraw to local bank accounts across Africa." },
    { icon: Globe2, title: "International support", body: "Trade cards from the US, UK, Canada and Europe with payouts in NGN, GHS, KES, ZAR and more." },
    { icon: Lock, title: "Transparent pricing", body: "No hidden spreads. Rates are locked to your trade at submission and never recalculated later." },
  ];

  const sellSteps = [
    { icon: Gift, title: "Select your gift card", body: "Choose the brand, country and card format, then enter your balance to see your exact payout." },
    { icon: Upload, title: "Upload card information", body: "Submit the card image and code securely. Our team verifies every trade against fraud checks." },
    { icon: CircleDollarSign, title: "Get paid after verification", body: "Once approved, funds land in your wallet instantly — withdraw to your bank anytime." },
  ];
  const buySteps = [
    { icon: ShoppingBag, title: "Select your desired gift card", body: "Browse the marketplace, filter by brand and country, and pick a denomination in stock." },
    { icon: CreditCard, title: "Complete payment", body: "Pay from your funded wallet. The price is locked at checkout — no surprises." },
    { icon: ShieldCheck, title: "Receive your card securely", body: "Codes are delivered instantly from inventory and revealed only to you, with a full audit trail." },
  ];

  return (
    <div>
      {/* ---------- HERO ---------- */}
      <section className="grain relative overflow-hidden border-b border-line bg-cream-light/80">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 top-24 size-[28rem] rounded-full bg-cream-dark/60 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-24 lg:pt-20">
          <div className="flex flex-col justify-center">
            <div className="mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-primary/[0.06] px-4 py-1.5 text-xs font-semibold text-ink-soft shadow-card">
              <span className="size-2 rounded-full bg-primary" />
              {stats.completedTrades > 0
                ? `${stats.completedTrades.toLocaleString()} verified trades completed`
                : "Now trading across Africa"}
            </div>
            <h1 className="font-display relative max-w-xl pb-4 text-[2.9rem] font-semibold leading-[1.02] tracking-tight text-ink after:absolute after:-bottom-0 after:left-0 after:h-1 after:w-16 after:rounded-full after:bg-primary sm:text-[4.2rem]">
              {heroHeading}
            </h1>
            <p className="mt-6 max-w-lg text-[1.05rem] leading-relaxed text-ink-muted">{heroSubtext}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={user ? "/dashboard/buy" : "/register"} className="btn btn-primary px-7 py-3.5 text-base">
                Buy gift cards <ArrowRight className="size-4" />
              </Link>
              <Link href={user ? "/dashboard/sell" : "/register?next=/dashboard/sell"} className="btn btn-outline px-7 py-3.5 text-base">
                Sell gift cards
              </Link>
            </div>
            <DarkPanel className="mt-12 max-w-lg rounded-2xl" contentClassName="grid grid-cols-3 gap-2 p-2">
              <dl className="contents">
              {[
                { icon: Layers3, label: "Brands supported", value: `${stats.brands}+` },
                { icon: Globe2, label: "Countries", value: `${stats.countries}+` },
                { icon: Timer, label: "Avg. payout time", value: stats.avgProcessing },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-cream/10 bg-cream/[0.05] px-3 py-4 sm:px-4">
                  <dt className="flex items-start gap-2 text-[0.62rem] font-bold uppercase tracking-[0.12em] leading-relaxed text-cream/45">
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
                      <s.icon className="size-3.5" />
                    </span>
                    <span className="pt-1">{s.label}</span>
                  </dt>
                  <dd className="mt-3 font-display text-2xl font-semibold tabular text-cream">{s.value}</dd>
                </div>
              ))}
              </dl>
            </DarkPanel>
          </div>
          <HeroCards brands={catalog.brands} />
        </div>

        {/* Brand marquee */}
        <div className="relative overflow-hidden border-y border-cream/10 bg-ink text-cream">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-gradient-to-r from-ink to-transparent sm:w-32" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 bg-gradient-to-l from-ink to-transparent sm:w-32" />
          <div className="mx-auto flex max-w-7xl flex-col sm:flex-row">
            <div className="relative z-20 hidden shrink-0 items-center justify-center border-r border-cream/10 px-6 sm:flex sm:w-52">
              <div className="text-center sm:text-left">
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-primary">Supported brands</p>
                <p className="mt-1 text-xs text-cream/55">Trade the names you know</p>
              </div>
            </div>
            <div className="min-w-0 flex-1 overflow-hidden py-4">
              <div className="flex w-max animate-marquee gap-3 px-6 motion-reduce:animate-none">
                {[...catalog.brands, ...catalog.brands].map((b, i) => (
                  <div
                    key={`${b.id}-${i}`}
                    className="flex shrink-0 items-center gap-2.5 rounded-full border border-cream/10 bg-cream/[0.06] py-2 pl-2 pr-4 transition-colors hover:bg-cream/[0.11]"
                  >
                    <BrandMark
                      name={b.name}
                      color={b.color}
                      textColor={b.textColor}
                      imageUrl={b.imageUrl}
                      size="sm"
                      fallbackLabel="name"
                      className="!bg-cream-deep !text-ink"
                    />
                    <span className="whitespace-nowrap text-sm font-semibold text-cream/85">{b.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- CALCULATOR ---------- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <SectionTitle
          center
          kicker="Live rate calculator"
          title="Know exactly what you'll get — before you trade"
          description="Real rates from our trading engine. Pick a brand, country and amount to see your instant quote."
          accent
        />
        <div className="mx-auto max-w-4xl">
          <RateCalculator
            brands={calcData.calcBrands}
            brandCountries={calcData.brandCountries}
            currencies={calcData.ccys}
            defaultCurrency={user?.preferredCurrency ?? "NGN"}
          />
        </div>
      </section>

      {/* ---------- CATEGORIES ---------- */}
      <section className="border-y border-line bg-cream-light/60 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionTitle
              kicker="Catalog"
              title="Trade the world's biggest brands"
              description="A growing catalog of brands, countries and card formats."
              accent
            />
            <Link href="/categories" className="btn btn-outline mb-10">View all categories</Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {catalog.cats.map((cat) => {
              const brands = catalog.brands.filter((b) => b.categoryId === cat.id);
              return (
                <Link
                  key={cat.id}
                  href={`/categories#${cat.slug}`}
                  className="card-surface group relative overflow-hidden p-6 transition-all hover:-translate-y-1 hover:shadow-lift"
                  style={{
                    background: `linear-gradient(145deg, ${cat.color}20 0%, #fbf9f4 62%)`,
                    borderColor: `${cat.color}40`,
                  }}
                >
                  <span className="absolute inset-x-0 top-0 h-1" style={{ background: cat.color }} />
                  <span
                    className="pointer-events-none absolute -right-12 -top-14 size-36 rounded-full opacity-15 blur-3xl"
                    style={{ backgroundColor: cat.color }}
                  />
                  <div className="relative">
                  <div className="flex items-center justify-between">
                    <div className="flex -space-x-3">
                      {brands.slice(0, 3).map((b) => (
                        <BrandMark key={b.id} name={b.name} color={b.color} textColor={b.textColor} imageUrl={b.imageUrl} size="sm" className="ring-2 ring-cream-light" />
                      ))}
                    </div>
                    <span className="chip" style={{ background: `${cat.color}18`, color: cat.color }}>
                      {brands.length} brands
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-xl font-semibold text-ink transition-colors group-hover:text-ink-soft">{cat.name}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{cat.description}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------- HOW IT WORKS ---------- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <SectionTitle center kicker="How it works" title="Three steps. Zero guesswork." accent />
        <div className="grid gap-6 lg:grid-cols-2">
          {[
            { label: "Selling a card", steps: sellSteps, href: "/dashboard/sell", cta: "Start selling", dark: false },
            { label: "Buying a card", steps: buySteps, href: "/dashboard/buy", cta: "Start buying", dark: true },
          ].map((col) => (
            <div key={col.label} className={cn(
              "relative overflow-hidden rounded-2xl p-7 sm:p-9",
              col.dark ? "!bg-ink text-cream shadow-lift" : "card-surface",
            )}>
              {col.dark && (
                <>
                  <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/20 blur-3xl" />
                  <div className="grain pointer-events-none absolute inset-0 opacity-25" />
                </>
              )}
              <div className="relative">
              <p className={cn(
                "text-xs font-bold uppercase tracking-[0.18em]",
                col.dark ? "text-cream/45" : "text-ink-muted",
              )}>{col.label}</p>
              <ol className="mt-7 space-y-7">
                {col.steps.map((s, i) => (
                  <li key={s.title} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <span className={cn(
                        "grid size-11 shrink-0 place-items-center rounded-2xl",
                        col.dark ? "bg-primary text-white" : "bg-primary/10 text-primary",
                      )}>
                        <s.icon className="size-5" />
                      </span>
                      {i < col.steps.length - 1 && (
                        <span className={cn("mt-2 w-px flex-1", col.dark ? "bg-cream/10" : "bg-line")} />
                      )}
                    </div>
                    <div className="pb-1">
                      <p className={cn("font-display text-lg font-semibold", col.dark ? "text-cream" : "text-ink")}>
                        <span className={cn("mr-2 text-sm", col.dark ? "text-cream/45" : "text-ink-muted")}>0{i + 1}</span>{s.title}
                      </p>
                      <p className={cn("mt-1.5 text-sm leading-relaxed", col.dark ? "text-cream/65" : "text-ink-muted")}>{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <Link href={col.href} className={cn("btn mt-8 w-full sm:w-auto", col.dark ? "btn-primary" : "btn-outline")}>{col.cta} <ArrowRight className="size-4" /></Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- WHY US ---------- */}
      <section className="border-y border-line bg-cream-light/60 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle
            center
            kicker="Why CardNova"
            title="Built for trust, priced for you"
            description="Every part of the platform — from the ledger to the verification desk — is engineered for financial correctness and your peace of mind."
            accent
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {whyItems.map((item) => (
              <div key={item.title} className="card-surface group relative overflow-hidden border-t-2 border-t-primary/70 p-7 transition-all hover:-translate-y-1 hover:shadow-lift">
                <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-transform group-hover:scale-105">
                  <item.icon className="size-5.5" />
                </span>
                <h3 className="mt-5 font-display text-xl font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- TESTIMONIALS ---------- */}
      {testimonials.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.4fr]">
            <SectionTitle
              kicker="Community"
              title="Traders who trust us with their cards"
              description="Real reviews from verified customers across Nigeria, Ghana, Kenya and beyond."
              accent
            />
            <TestimonialCarousel items={testimonials} />
          </div>
        </section>
      )}

      {/* ---------- FAQ ---------- */}
      <section className="mx-auto max-w-4xl px-4 pb-16 sm:px-6 lg:pb-24">
        <SectionTitle center kicker="FAQ" title="Questions, answered" accent />
        <FaqAccordion items={faqs} />
        <div className="mt-8 text-center">
          <Link href="/faqs" className="btn btn-ghost">Browse all FAQs <ArrowRight className="size-4" /></Link>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-[2rem] bg-ink px-6 py-16 text-center text-cream shadow-lift sm:px-12">
          <div className="grain absolute inset-0 opacity-30" />
          <div className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-cream-dark/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-24 size-72 rounded-full bg-cream-dark/10 blur-3xl" />
          <div className="relative">
            <Headphones className="mx-auto mb-6 size-8 text-cream-dark" />
            <h2 className="font-display mx-auto max-w-2xl text-3xl font-semibold leading-tight sm:text-5xl">
              Ready to trade your first card?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-cream/60 sm:text-base">
              Create your free account in under two minutes. Verification is fast, payouts are faster.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/register" className="btn btn-primary px-8 py-3.5 text-base">Create free account</Link>
              <Link href="/rates" className="btn border border-cream/20 bg-cream/10 px-8 py-3.5 text-base text-cream hover:bg-cream hover:text-ink">View live rates</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
