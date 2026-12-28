"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Star, ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/components/ui";
import { Flag } from "@/components/brand";

export function FaqAccordion({ items }: { items: { id: string; question: string; answer: string }[] }) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);
  return (
    <div className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-cream-light shadow-card">
      {items.map((item) => {
        const open = openId === item.id;
        return (
          <div key={item.id}>
            <button
              onClick={() => setOpenId(open ? null : item.id)}
              className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
            >
              <span className={cn("font-display text-lg font-medium transition-colors", open ? "text-ink" : "text-ink-soft")}>
                {item.question}
              </span>
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-full border border-line transition-all", open && "rotate-180 bg-ink text-cream")}>
                <ChevronDown className="size-4" />
              </span>
            </button>
            <div className={cn("grid transition-all duration-300", open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
              <div className="overflow-hidden">
                <p className="px-6 pb-6 text-sm leading-relaxed text-ink-muted">{item.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function TestimonialCarousel({
  items,
}: {
  items: { id: string; name: string; countryIso2: string; rating: number; body: string }[];
}) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % items.length), 6000);
    return () => clearInterval(t);
  }, [items.length]);
  if (!items.length) return null;
  const item = items[index];

  return (
    <div className="relative overflow-hidden rounded-3xl border border-cream/10 bg-[linear-gradient(145deg,#191916_0%,#24231d_58%,#191916_100%)] p-8 text-cream shadow-lift sm:p-12">
      <div className="grain pointer-events-none absolute inset-0 opacity-25" />
      <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 size-64 rounded-full bg-cream-dark/10 blur-3xl" />
      <span aria-hidden="true" className="pointer-events-none absolute right-8 top-3 font-display text-[8rem] leading-none text-cream/[0.045]">“</span>
      <div className="relative">
        <div className="inline-flex items-center gap-1 rounded-full border border-cream/10 bg-cream/[0.06] px-3 py-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star
              key={i}
              style={i < item.rating ? { fill: "#F4B942", color: "#F4B942" } : undefined}
              className={cn(
                "size-4",
                i < item.rating ? "fill-gold text-gold" : "fill-transparent text-cream/20",
              )}
            />
          ))}
        </div>
        <blockquote className="mt-6 min-h-28 font-display text-2xl font-medium leading-snug sm:text-[1.75rem]">
          “{item.body}”
        </blockquote>
        <div className="mt-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-full border border-primary/30 bg-primary/15 text-sm font-bold text-primary">
              {item.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
            </span>
            <div>
              <p className="text-sm font-semibold">{item.name}</p>
              <p className="flex items-center gap-1.5 text-xs text-cream/55">
                <Flag iso2={item.countryIso2} size="sm" /> Verified customer
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setIndex((index - 1 + items.length) % items.length)} className="grid size-9 place-items-center rounded-full border border-cream/15 bg-cream/[0.05] transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary" aria-label="Previous">
              <ArrowLeft className="size-4" />
            </button>
            <button onClick={() => setIndex((index + 1) % items.length)} className="grid size-9 place-items-center rounded-full border border-cream/15 bg-cream/[0.05] transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary" aria-label="Next">
              <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
        <div className="mt-6 flex gap-1.5">
          {items.map((_, i) => (
            <button key={i} onClick={() => setIndex(i)} aria-label={`Slide ${i + 1}`}
              className={cn("h-1 rounded-full transition-all", i === index ? "w-8 bg-primary" : "w-3 bg-cream/20")} />
          ))}
        </div>
      </div>
    </div>
  );
}
