import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getBlogPosts } from "@/lib/data";
import { SectionTitle } from "@/components/ui";
import { formatDate } from "@/lib/core";

export const metadata: Metadata = { title: "Blog" };
export const dynamic = "force-dynamic";

export default async function BlogPage() {
  const posts = await getBlogPosts(24);
  const [featured, ...rest] = posts;
  return (
    <div>
      <section className="grain relative overflow-hidden border-b border-line bg-cream-light/80">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 top-24 size-[28rem] rounded-full bg-cream-dark/60 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-4 py-16 text-center sm:px-6 lg:py-24">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">The CardNova journal</p>
          <h1 className="font-display mt-3 text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
            Ideas for smarter gift-card trading
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[1.02rem] leading-relaxed text-ink-muted">
            Guides, market insights and product updates from the trading desk.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        {featured && (
          <Link href={`/blog/${featured.slug}`} className="card-surface group mb-12 grid overflow-hidden p-0 sm:grid-cols-[.9fr_1.1fr]">
            <div className="relative min-h-64 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={featured.coverImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/55 to-transparent" />
            </div>
            <div className="flex flex-col justify-center p-7 sm:p-10">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Featured article · {formatDate(featured.publishedAt)}</p>
              <h2 className="font-display mt-3 text-3xl font-semibold leading-tight text-ink transition-colors group-hover:text-ink-soft">{featured.title}</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{featured.excerpt}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">Read article <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></span>
            </div>
          </Link>
        )}
        {rest.length > 0 && (
          <>
            <SectionTitle kicker="Latest stories" title="Guides from the trading desk" accent />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((post) => (
                <Link key={post.id} href={`/blog/${post.slug}`} className="card-surface group overflow-hidden p-0 transition-all hover:-translate-y-1 hover:shadow-lift">
                  <div className="relative h-36 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={post.coverImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/45 to-transparent" />
                  </div>
                  <div className="p-6">
                    <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-primary">{formatDate(post.publishedAt)}</p>
                    <h3 className="font-display mt-2 text-xl font-semibold leading-snug text-ink">{post.title}</h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">{post.excerpt}</p>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
