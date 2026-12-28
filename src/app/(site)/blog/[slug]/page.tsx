import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getBlogPost } from "@/lib/data";
import { formatDate } from "@/lib/core";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  return { title: post?.title ?? "Blog" };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  if (!post || !post.published) notFound();
  return (
    <div>
      <section className="grain relative overflow-hidden border-b border-line bg-cream-light/80">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="relative mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:py-24">
          <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted transition-colors hover:text-ink">
            <ArrowLeft className="size-4" /> All articles
          </Link>
          <div className="relative mt-8 h-72 overflow-hidden rounded-[2rem] border border-line shadow-lift sm:h-96">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={post.coverImageUrl} alt={post.title} className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-7 sm:p-10">
              <span className="inline-flex rounded-full border border-cream/20 bg-ink/40 px-3 py-1.5 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-cream/85 backdrop-blur">
                CardNova journal
              </span>
            </div>
          </div>
          <p className="mt-8 text-xs font-bold uppercase tracking-[0.18em] text-primary">{formatDate(post.publishedAt)}</p>
          <h1 className="font-display mt-3 text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">{post.title}</h1>
          <p className="mt-4 text-lg leading-relaxed text-ink-muted">{post.excerpt}</p>
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="relative overflow-hidden rounded-[2rem] border border-line bg-cream-light shadow-card">
          <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative border-b border-line px-7 py-5 sm:px-10">
            <div className="flex items-center gap-3">
              <span className="h-8 w-1 rounded-full bg-primary" />
              <div>
                <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-primary">CardNova journal</p>
                <p className="mt-1 text-xs text-ink-muted">Ideas, guidance and product updates from our trading desk.</p>
              </div>
            </div>
          </div>
          <article className="relative p-7 sm:p-10">
        {post.body.split("\n\n").map((block, i) => {
          const isHeading = /^[0-9]+\.|^[A-Z][A-Z &,'-]+$/.test(block.split("\n")[0]) && block.length < 140;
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
