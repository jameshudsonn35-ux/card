import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MessageSquareText, Clock, Building2 } from "lucide-react";
import { getPage } from "@/lib/data";
import { getSetting } from "@/lib/quotes";
import { DarkPanel, SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Contact Us" };
export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const [page, supportEmail] = await Promise.all([getPage("contact"), getSetting("support_email", "support@cardnova.app")]);
  return (
    <div>
      <section className="grain relative overflow-hidden border-b border-line bg-cream-light/80">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 top-24 size-[28rem] rounded-full bg-cream-dark/60 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-4 py-16 text-center sm:px-6 lg:py-24">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">Contact CardNova</p>
          <h1 className="font-display mt-3 text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
            We’re here when you need us
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[1.02rem] leading-relaxed text-ink-muted">
            Get account help, trade support or partnership answers from a team that understands every step of the process.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:py-24">
        <SectionTitle
          center
          kicker="Support channels"
          title="Choose the fastest way to reach us"
          description="For trade-specific questions, a support ticket gives our team the context they need."
          accent
        />
        <div className="grid gap-5 md:grid-cols-2">
          {[
            {
              icon: Mail,
              title: "Email support",
              body: "For account help, trade questions and general enquiries.",
              action: supportEmail,
              href: `mailto:${supportEmail}`,
            },
            {
              icon: MessageSquareText,
              title: "Support tickets",
              body: "Fastest for anything about a specific trade — include your reference.",
              action: "Open a ticket",
              href: "/dashboard/support",
            },
          ].map((item) => (
            <div key={item.title} className="card-surface group relative overflow-hidden p-7">
              <span className="pointer-events-none absolute -right-12 -top-14 size-36 rounded-full bg-primary/10 blur-3xl" />
              <span className="relative grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-transform group-hover:scale-105">
                <item.icon className="size-5.5" />
              </span>
              <h3 className="relative mt-5 font-display text-xl font-semibold text-ink">{item.title}</h3>
              <p className="relative mt-2 text-sm leading-relaxed text-ink-muted">{item.body}</p>
              {item.href.startsWith("mailto:") ? (
                <a href={item.href} className="relative mt-5 inline-flex items-center text-sm font-semibold text-primary hover:opacity-75">
                  {item.action} <span className="ml-1.5">→</span>
                </a>
              ) : (
                <Link href={item.href} className="relative mt-5 inline-flex items-center text-sm font-semibold text-primary hover:opacity-75">
                  {item.action} <span className="ml-1.5">→</span>
                </Link>
              )}
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {[
            { icon: Clock, title: "Support hours", body: "Monday – Saturday", detail: "8:00 – 22:00 West Africa Time" },
            { icon: Building2, title: "Partnerships", body: "Volume trading and business accounts.", detail: "partners@cardnova.app" },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-4 rounded-2xl border border-line bg-cream-light/70 p-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-primary/25 text-primary">
                <item.icon className="size-4.5" />
              </span>
              <div>
                <h3 className="font-display text-lg font-semibold text-ink">{item.title}</h3>
                <p className="mt-1 text-sm text-ink-muted">{item.body}</p>
                <p className="mt-1 text-sm font-semibold text-ink">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>

        {page && (
          <DarkPanel className="mt-8 rounded-[2rem]" contentClassName="p-7 sm:p-9">
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-primary">A note from our support team</p>
            <div className="mt-4 space-y-3">
              {page.body.split("\n\n").map((p, i) => (
                <p key={i} className="text-sm leading-relaxed text-cream/65">{p}</p>
              ))}
            </div>
          </DarkPanel>
        )}
      </section>
    </div>
  );
}
