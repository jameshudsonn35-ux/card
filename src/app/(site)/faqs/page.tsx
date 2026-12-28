import type { Metadata } from "next";
import { getPublicFaqs } from "@/lib/data";
import { FaqAccordion } from "@/components/interactive";
import { SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "FAQs" };
export const dynamic = "force-dynamic";

export default async function FaqsPage() {
  const items = await getPublicFaqs(50);
  const groups = items.reduce<Record<string, typeof items>>((acc, f) => {
    (acc[f.category] ??= []).push(f);
    return acc;
  }, {});
  return (
    <div>
      <section className="grain relative overflow-hidden border-b border-line bg-cream-light/80">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 top-24 size-[28rem] rounded-full bg-cream-dark/60 blur-3xl" />
        <div className="relative mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 lg:py-24">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">CardNova help centre</p>
          <h1 className="font-display mt-3 text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
            Answers before you trade
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[1.02rem] leading-relaxed text-ink-muted">
            Everything you need to know about buying, selling, payouts and account security.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="space-y-12">
          {Object.entries(groups).map(([category, faqs], index) => (
            <section key={category}>
              <div className="mb-5 flex items-end justify-between gap-4">
                <SectionTitle kicker={category} title={index === 0 ? "Start with the essentials" : "More helpful answers"} accent />
                <span className="mb-10 rounded-full border border-line bg-cream-light px-3 py-1.5 text-xs font-semibold text-ink-muted">
                  {faqs.length} answer{faqs.length === 1 ? "" : "s"}
                </span>
              </div>
              <FaqAccordion items={faqs} />
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
