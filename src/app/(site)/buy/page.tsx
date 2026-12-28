import type { Metadata } from "next";
import { Zap, ShieldCheck, BadgeDollarSign } from "lucide-react";
import { getMarketplaceView } from "@/lib/data";
import { MarketplaceBrowser } from "@/components/marketplace";

export const metadata: Metadata = { title: "Buy Gift Cards" };

export default async function BuyPage() {
  const data = await getMarketplaceView();
  return (
    <div>
      <section className="grain relative overflow-hidden border-b border-line bg-cream-light/80">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 top-24 size-[28rem] rounded-full bg-cream-dark/60 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-4 py-16 text-center sm:px-6 lg:py-24">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">Buy gift cards</p>
          <h1 className="font-display mt-3 text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
            Gift cards, ready when you are
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[1.02rem] leading-relaxed text-ink-muted">
            Choose a verified brand, pay from your wallet and reveal your code the moment checkout is complete.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="mb-12 grid gap-5 rounded-2xl border border-line bg-cream-light/70 p-5 sm:grid-cols-3 sm:divide-x sm:divide-line sm:p-6">
          {[
            { icon: Zap, title: "Instant delivery", body: "Codes arrive the moment your payment clears." },
            { icon: ShieldCheck, title: "Verified stock", body: "Every card is sourced and checked by our team." },
            { icon: BadgeDollarSign, title: "Fair pricing", body: "Transparent prices, no hidden markups at checkout." },
          ].map((f) => (
            <div key={f.title} className="flex items-start gap-3 sm:px-5 first:sm:pl-0 last:sm:pr-0">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><f.icon className="size-4.5" /></span>
              <div>
                <p className="text-sm font-semibold text-ink">{f.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{f.body}</p>
              </div>
            </div>
          ))}
        </div>
        <MarketplaceBrowser {...data} mode="public" />
      </section>
    </div>
  );
}
