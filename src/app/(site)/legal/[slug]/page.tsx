import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/data";
import { formatDate } from "@/lib/core";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPage(slug);
  return { title: page?.title ?? "Legal" };
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await getPage(slug);
  if (!page) notFound();
  return (
    <div>
      <section className="grain relative overflow-hidden border-b border-line bg-cream-light/80">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="relative mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 lg:py-24">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">CardNova legal</p>
          <h1 className="font-display mt-3 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">{page.title}</h1>
          <p className="mt-3 text-sm text-ink-muted">Last updated {formatDate(page.updatedAt)}</p>
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="relative overflow-hidden rounded-[2rem] border border-line bg-cream-light shadow-card">
          <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative border-b border-line px-7 py-5 sm:px-10">
            <div className="flex items-center gap-3">
              <span className="h-8 w-1 rounded-full bg-primary" />
              <div>
                <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-primary">Legal document</p>
                <p className="mt-1 text-xs text-ink-muted">Read the terms that apply to your use of CardNova.</p>
              </div>
            </div>
          </div>
          <article className="relative p-7 sm:p-10">
        {page.body.split("\n\n").map((block, i) => {
          const isHeading = /^[0-9]+\.|^[A-Z][A-Z &]+$/.test(block.split("\n")[0]) && block.length < 120;
          if (isHeading) {
            const [head, ...rest] = block.split("\n");
            return (
              <div key={i} className="mt-6 first:mt-0">
                <h2 className="font-display text-xl font-semibold text-ink">{head}</h2>
                {rest.length > 0 && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{rest.join(" ")}</p>}
              </div>
            );
          }
          return <p key={i} className="mt-4 text-sm leading-relaxed text-ink-soft first:mt-0">{block}</p>;
        })}
          </article>
        </div>
      </section>
    </div>
  );
}
