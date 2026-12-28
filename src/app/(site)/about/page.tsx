import type { Metadata } from "next";
import { getPage, getPublicStats } from "@/lib/data";
import { DarkPanel, SectionTitle } from "@/components/ui";
import { Globe2, ShieldCheck, TrendingUp, Database, LockKeyhole, ClipboardCheck } from "lucide-react";

export const metadata: Metadata = { title: "About Us" };
export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const [page, stats] = await Promise.all([getPage("about"), getPublicStats()]);
  return (
    <div>
      <section className="grain relative overflow-hidden border-b border-line bg-cream-light/80">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 top-24 size-[28rem] rounded-full bg-cream-dark/60 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:py-24">
          <div className="flex flex-col justify-center">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">
              <span className="h-px w-5 rounded-full bg-primary" /> About CardNova
            </p>
            <h1 className="font-display relative mt-4 max-w-xl pb-4 text-4xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-5xl">
              Built for the way Africa trades
            </h1>
            <div className="mt-6 max-w-xl space-y-4 text-[0.98rem] leading-relaxed text-ink-soft">
              {(page?.body ?? "").split("\n\n").slice(0, 3).map((p, i) => <p key={i}>{p}</p>)}
            </div>
          </div>
          <DarkPanel className="rounded-[2rem]" contentClassName="p-6 sm:p-8">
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-cream/45">What drives CardNova</p>
            <div className="mt-6 divide-y divide-cream/10">
              {[
                { icon: Globe2, title: `${stats.countries}+ countries`, body: "Local payouts across African markets, with cards from the US, UK, Canada and Europe." },
                { icon: ShieldCheck, title: "Verification-first", body: "Every trade passes fraud checks and staff review before a wallet is credited." },
                { icon: TrendingUp, title: "Live trading rates", body: "Brand, country, format and denomination pricing responds to real market conditions." },
              ].map((f) => (
                <div key={f.title} className="flex items-start gap-4 py-5 first:pt-0 last:pb-0">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
                    <f.icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-cream">{f.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-cream/60">{f.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </DarkPanel>
        </div>
      </section>

      <section className="border-b border-line bg-cream-light/60 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle center kicker="Our promise" title="Financial correctness, always" accent />
          <div className="mx-auto grid max-w-5xl gap-5 sm:grid-cols-3">
          {[
            { icon: Database, v: "Double-entry", l: "ledger for every movement" },
            { icon: LockKeyhole, v: "Encrypted", l: "card codes at rest" },
            { icon: ClipboardCheck, v: "Audited", l: "every staff action logged" },
          ].map((s) => (
            <div key={s.v} className="card-surface group relative overflow-hidden p-7 text-center">
              <span className="pointer-events-none absolute -right-10 -top-12 size-28 rounded-full bg-primary/10 blur-2xl" />
              <span className="relative mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-transform group-hover:scale-105">
                <s.icon className="size-5.5" />
              </span>
              <p className="relative mt-5 font-display text-2xl font-semibold text-ink">{s.v}</p>
              <p className="relative mt-1 text-sm text-ink-muted">{s.l}</p>
            </div>
          ))}
          </div>
        </div>
      </section>
    </div>
  );
}
