import type { Metadata } from "next";
import Link from "next/link";
import { getCatalog } from "@/lib/data";
import { BrandMark } from "@/components/brand";
import { SectionTitle } from "@/components/ui";
import { ArrowRight, ShoppingBag, TrendingUp } from "lucide-react";

export const metadata: Metadata = { title: "Gift Card Categories" };

export default async function CategoriesPage() {
  const { cats, brands } = await getCatalog();
  return (
    <div>
      <section className="grain relative overflow-hidden border-b border-line bg-cream-light/80">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 top-24 size-[28rem] rounded-full bg-cream-dark/60 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-4 py-16 text-center sm:px-6 lg:py-24">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">Gift card categories</p>
          <h1 className="font-display mt-3 text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
            Find a brand you already know
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[1.02rem] leading-relaxed text-ink-muted">
            Browse every supported brand. Availability varies by country, denomination and card format.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="space-y-16">
        {cats.map((cat) => {
          const catBrands = brands.filter((b) => b.categoryId === cat.id);
          return (
            <section key={cat.id} id={cat.slug} className="scroll-mt-24">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <SectionTitle
                  kicker={cat.name}
                  title={cat.description || cat.name}
                  accent
                />
                <span className="mb-10 inline-flex items-center gap-2 rounded-full border border-line bg-cream-light px-3 py-1.5 text-xs font-semibold text-ink-muted">
                  <span className="size-2 rounded-full" style={{ background: cat.color }} />
                  {catBrands.length} brand{catBrands.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {catBrands.map((b) => (
                  <div key={b.id} className="card-surface group relative overflow-hidden p-5 transition-all hover:-translate-y-1 hover:shadow-lift">
                    <span className="pointer-events-none absolute -right-12 -top-14 size-32 rounded-full bg-primary/10 blur-3xl" />
                    <div className="relative flex items-start gap-4">
                      <BrandMark
                        name={b.name}
                        color={b.color}
                        textColor={b.textColor}
                        imageUrl={b.imageUrl}
                        size="md"
                        fallbackLabel="name"
                        className="!bg-cream-deep !text-ink"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-ink">{b.name}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {b.buyEnabled && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-[0.65rem] font-semibold text-primary">
                              <ShoppingBag className="size-3" /> Buy
                            </span>
                          )}
                          {b.sellEnabled && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-1 text-[0.65rem] font-semibold text-success">
                              <TrendingUp className="size-3" /> Sell
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {b.buyEnabled && (
                      <Link
                        href="/buy"
                        className="relative mt-5 flex items-center justify-between rounded-xl border border-line bg-cream px-3.5 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
                        aria-label={`Buy ${b.name}`}
                      >
                        Browse card values <ArrowRight className="size-3.5" />
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
        </div>
      </div>
    </div>
  );
}
