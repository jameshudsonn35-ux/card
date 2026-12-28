import Link from "next/link";
import { Logo } from "@/components/site-header";
import { BrandMark } from "@/components/brand";
import { cn, DarkPanel } from "@/components/ui";

function AuthGiftCards() {
  const cards = [
    {
      name: "Visa",
      color: "#1A1F71",
      textColor: "#FFFFFF",
      imageUrl: "https://cdn.jsdelivr.net/npm/@thesvg/static@4.1.11/dist/svg/visa/default.svg",
      className: "left-[31%] top-[25%] z-20 w-64 rotate-[2deg]",
    },
    {
      name: "Apple",
      color: "#000000",
      textColor: "#FFFFFF",
      imageUrl: "https://cdn.jsdelivr.net/npm/@thesvg/static@4.1.11/dist/svg/apple/default.svg",
      className: "left-[7%] top-[17%] z-10 w-56 -rotate-[8deg]",
    },
    {
      name: "Amazon",
      color: "#FF9900",
      textColor: "#191916",
      imageUrl: "https://cdn.jsdelivr.net/npm/@thesvg/static@4.1.11/dist/svg/amazon/default.svg",
      className: "right-[7%] top-[53%] z-10 w-56 rotate-[7deg]",
    },
  ];

  return (
    <div className="relative h-[390px] overflow-hidden" aria-hidden>
      {cards.map((card) => (
        <div
          key={card.name}
          className={`absolute overflow-hidden rounded-2xl border border-white/15 p-5 shadow-pop ${card.className}`}
          style={{ background: `linear-gradient(135deg, ${card.color}, ${card.color}dd)`, color: card.textColor }}
        >
          <div className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <div className="flex items-start justify-between">
              <span className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
                <BrandMark name={card.name} color={card.color} textColor={card.textColor} imageUrl={card.imageUrl} size="sm" />
                {card.name}
              </span>
              <span className="text-[0.6rem] font-bold uppercase tracking-widest opacity-70">Digital card</span>
            </div>
            <div className="mt-7 flex items-end justify-between">
              <div>
                <p className="text-[0.65rem] font-medium opacity-60">Instant delivery</p>
                <div className="mt-2 h-1.5 w-16 rounded-full bg-current opacity-40" />
              </div>
              <span className="font-display text-xl font-semibold tabular">$100</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AuthShell({
  children, title, subtitle, portal, topSpacing,
}: {
  children: React.ReactNode;
  title: string;
  subtitle: string;
  portal?: string;
  topSpacing?: boolean;
}) {
  return (
    <div className="grid min-h-screen lg:h-screen lg:grid-cols-[1fr_1.1fr] lg:overflow-hidden">
      <DarkPanel
        className="hidden min-h-screen bg-[linear-gradient(145deg,#191916_0%,#24231d_58%,#191916_100%)] lg:block lg:h-screen lg:overflow-hidden"
        contentClassName="flex min-h-screen flex-col p-12"
      >
        <div className="flex items-center justify-between">
          <Logo dark />
          <span className="inline-flex items-center gap-2 rounded-full border border-cream/10 bg-cream/10 px-3 py-1.5 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-cream/60">
            <span className="size-1.5 rounded-full bg-primary" />
            Secure platform
          </span>
        </div>
        <div>
          {portal && <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-cream-dark">{portal}</p>}
          <div className="mt-8">
            <h2 className="font-display mt-2 max-w-md text-3xl font-semibold leading-tight">
              Trade gift cards with total confidence.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-cream/60">
              Buy and sell verified gift cards with transparent rates, secure delivery and fast payouts.
            </p>
          </div>
          <div className="mt-6">
            <AuthGiftCards />
          </div>
        </div>
      </DarkPanel>
      <div className="flex flex-col bg-cream lg:h-screen lg:overflow-y-auto">
        <div className="flex items-center justify-between p-6 lg:hidden">
          <Logo />
          <Link href="/" className="text-sm font-medium text-ink-muted hover:text-ink">← Home</Link>
        </div>
        <div className={cn(
          "flex flex-1 justify-center px-4 pb-16 sm:px-8",
          topSpacing ? "items-start pt-16 sm:pt-20" : "items-center",
        )}>
          <div className="w-full max-w-md">
            <div className="mb-8">
              <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">{title}</h1>
              <p className="mt-2 text-sm text-ink-muted">{subtitle}</p>
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
