import Link from "next/link";
import { ShieldCheck, Lock, Globe2 } from "lucide-react";
import { Logo } from "@/components/site-header";

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Trade",
    links: [
      { href: "/buy", label: "Buy gift cards" },
      { href: "/sell", label: "Sell gift cards" },
      { href: "/rates", label: "Live rates" },
      { href: "/categories", label: "Categories" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About us" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/blog", label: "Blog" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: "/faqs", label: "FAQs" },
      { href: "/contact", label: "Help centre" },
      { href: "/legal/refund-policy", label: "Refund policy" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/legal/terms", label: "Terms & conditions" },
      { href: "/legal/privacy", label: "Privacy policy" },
      { href: "/legal/aml-policy", label: "AML & fraud prevention" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-ink text-cream">
      <div className="grain pointer-events-none absolute inset-0 opacity-[0.35]" />
      <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-16 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_2fr]">
          <div>
              <Logo dark />
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-cream/65">
                The trusted marketplace for buying and selling gift cards across Africa and beyond — competitive rates, verified trades, and fast local payouts.
              </p>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-3">
                {[
                  { icon: ShieldCheck, label: "Verified trades" },
                  { icon: Lock, label: "Encrypted codes" },
                  { icon: Globe2, label: "13+ countries" },
                ].map((b) => (
                  <span key={b.label} className="flex items-center gap-2 text-xs font-semibold text-cream/75">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full border border-primary/30 text-primary">
                      <b.icon className="size-3.5" />
                    </span>
                    {b.label}
                  </span>
                ))}
              </div>
              <div className="mt-8 border-t border-cream/10 pt-6">
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-cream/45">Payment methods</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {["VISA", "MASTERCARD", "BANK TRANSFER", "PAYSTACK"].map((p) => (
                    <span key={p} className="rounded-md border border-cream/15 px-3 py-1.5 text-[0.62rem] font-bold tracking-wider text-cream/70">
                      {p}
                    </span>
                  ))}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-cream/40">{col.title}</h4>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((l) => (
                    <li key={l.href + l.label}>
                      <Link href={l.href} className="text-sm text-cream/75 transition-colors hover:text-cream">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-16 select-none border-t border-cream/10 pt-10">
          <p className="font-display text-center text-[18vw] font-bold leading-[0.85] tracking-tight text-cream/[0.07] lg:text-[10rem]">
            CardNova
          </p>
        </div>

        <div className="mt-6 flex flex-col items-center justify-between gap-3 text-xs text-cream/40 sm:flex-row">
          <p>© {new Date().getFullYear()} CardNova Technologies. All rights reserved.</p>
          <p>Gift card brands are trademarks of their respective owners. CardNova is an independent trading platform.</p>
        </div>
      </div>
    </footer>
  );
}
