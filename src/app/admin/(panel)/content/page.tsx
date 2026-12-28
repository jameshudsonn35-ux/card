import { desc, asc } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { websitePages, faqs, testimonials, blogPosts } from "@/db/schema";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { Flag } from "@/components/brand";
import { PageEditor, FaqForm, FaqDelete, BlogForm, TestimonialActions } from "@/components/admin-forms";
import { formatDateTime } from "@/lib/core";
import { Star } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Content & CMS" };

const TABS = [["pages", "Pages"], ["faqs", "FAQs"], ["testimonials", "Testimonials"], ["blog", "Blog"]];

export default async function ContentAdminPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireStaff(["content.manage"]);
  const sp = await searchParams;
  const tab = sp.tab ?? "pages";

  const [pages, faqRows, testimonialRows, posts] = await Promise.all([
    db.select().from(websitePages).orderBy(asc(websitePages.slug)),
    db.select().from(faqs).orderBy(asc(faqs.displayOrder)),
    db.select().from(testimonials).orderBy(desc(testimonials.createdAt)),
    db.select().from(blogPosts).orderBy(desc(blogPosts.createdAt)),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader title="Content management" description="Every public page, FAQ, testimonial and post is editable here — no code changes needed." />
      <div className="flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <a key={key} href={`/admin/content?tab=${key}`} className={`chip px-3.5 py-2 text-xs ${tab === key ? "bg-ink text-cream" : "bg-cream-deep text-ink-soft"}`}>{label}</a>
        ))}
      </div>

      {tab === "pages" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {pages.map((p) => (
            <Card key={p.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-semibold text-ink">{p.title}</h3>
                  <p className="text-xs text-ink-muted">/{p.slug.startsWith("about") || p.slug.startsWith("contact") ? p.slug : `legal/${p.slug}`} · updated {formatDateTime(p.updatedAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={p.status} />
                  <PageEditor page={p} />
                </div>
              </div>
              <p className="mt-3 line-clamp-3 text-sm text-ink-muted">{p.body}</p>
            </Card>
          ))}
        </div>
      )}

      {tab === "faqs" && (
        <div className="space-y-4">
          <div className="flex justify-end"><FaqForm /></div>
          {faqRows.map((f) => (
            <Card key={f.id} className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[0.68rem] font-bold uppercase tracking-wide text-ink-muted">{f.category}</p>
                <h3 className="mt-1 font-semibold text-ink">{f.question}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{f.answer}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <StatusBadge status={f.active ? "active" : "disabled"} />
                <FaqForm faq={f} />
                <FaqDelete id={f.id} />
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === "testimonials" && (
        <div className="space-y-4">
          <p className="rounded-2xl bg-info-soft px-5 py-3.5 text-sm text-info">
            Only approved testimonials appear on the public site. Featured ones lead the carousel.
          </p>
          {testimonialRows.map((t) => (
            <Card key={t.id} className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{t.name}</span>
                  <Flag iso2={t.countryIso2} size="sm" />
                  <span className="flex">{Array.from({ length: t.rating }).map((_, i) => <Star key={i} className="size-3.5 fill-warning text-warning" />)}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t.body}</p>
                <p className="mt-1 text-xs text-ink-muted">{formatDateTime(t.createdAt)}</p>
              </div>
              <TestimonialActions id={t.id} approved={t.approved} featured={t.featured} />
            </Card>
          ))}
        </div>
      )}

      {tab === "blog" && (
        <div className="space-y-4">
          <div className="flex justify-end"><BlogForm /></div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {posts.map((p) => (
              <Card key={p.id} className="overflow-hidden p-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.coverImageUrl} alt="" className="h-20 w-full object-cover" />
                <div className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold leading-snug text-ink">{p.title}</h3>
                    <StatusBadge status={p.published ? "published" : "draft"} />
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-ink-muted">{p.excerpt}</p>
                  <div className="mt-4"><BlogForm post={p} /></div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
