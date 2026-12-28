import type { Metadata } from "next";
import Link from "next/link";
import { ScanSearch, FileCheck2, Wallet, ArrowRight } from "lucide-react";
import { getCalculatorData } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { RateCalculator } from "@/components/calculator";
import { SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Sell Gift Cards" };

export default async function SellPage() {
  const [calcData, user] = await Promise.all([getCalculatorData(), getSessionUser()]);
  const steps = [
    { icon: ScanSearch, title: "Tell us about your card", body: "Brand, country, format and balance. You see the exact payout before you commit." },
    { icon: FileCheck2, title: "Upload & verify", body: "Submit a clear card image and code. Our verification team reviews every trade against fraud checks." },
    { icon: Wallet, title: "Get paid to your wallet", body: "Approved trades credit your wallet instantly in your preferred currency. Withdraw anytime." },
  ];
  return (
    <div>
      <section className="grain relative overflow-hidden border-b border-line bg-cream-light/80">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 top-24 size-[28rem] rounded-full bg-cream-dark/60 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">Sell gift cards</p>
            <h1 className="font-display mt-3 text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
              Turn unused gift cards into cash — fast
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-[1.02rem] leading-relaxed text-ink-muted">
              Competitive, transparent rates for physical cards and e-codes. Your quote is locked the moment you submit.
            </p>
          </div>
          <div className="mx-auto mt-12 max-w-4xl">
            <RateCalculator
              brands={calcData.calcBrands}
              brandCountries={calcData.brandCountries}
              currencies={calcData.ccys}
              defaultCurrency={user?.preferredCurrency ?? "NGN"}
            />
          </div>
        </div>
      </section>
      <section className="border-b border-line bg-cream-light/60 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle center kicker="The process" title="Selling takes minutes, not days" accent />
          <div className="grid gap-5 md:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s.title} className="card-surface group relative overflow-hidden p-7">
                <span className="pointer-events-none absolute -right-10 -top-12 size-28 rounded-full bg-primary/10 blur-2xl" />
                <div className="flex items-center justify-between">
                  <span className="relative grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-transform group-hover:scale-105"><s.icon className="size-5.5" /></span>
                  <span className="font-display text-4xl font-semibold text-primary/20">0{i + 1}</span>
                </div>
                <h3 className="relative mt-5 font-display text-xl font-semibold text-ink">{s.title}</h3>
                <p className="relative mt-2 text-sm leading-relaxed text-ink-muted">{s.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link href={user ? "/dashboard/sell" : "/register?next=/dashboard/sell"} className="btn btn-primary px-8 py-3.5 text-base">
              Sell a card now <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
