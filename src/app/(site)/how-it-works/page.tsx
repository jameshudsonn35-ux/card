import type { Metadata } from "next";
import Link from "next/link";
import {
  Gift, Upload, CircleDollarSign, ShoppingBag, CreditCard, ShieldCheck,
  ArrowRight, Lock, FileCheck2, BellRing,
} from "lucide-react";
import { cn, SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "How It Works" };

export default function HowItWorksPage() {
  const flows = [
    {
      label: "Selling gift cards",
      kicker: "Cash out",
      dark: false,
      steps: [
        { icon: Gift, title: "Select your gift card", body: "Choose the brand, issuing country and card format. Enter the balance and see your exact payout — the rate is locked to your trade." },
        { icon: Upload, title: "Upload the required card information", body: "Submit a clear photo of the card and its code through our encrypted upload. E-codes require the code; physical cards require images." },
        { icon: CircleDollarSign, title: "Get paid after successful verification", body: "Our verification desk reviews every submission. Approved trades credit your wallet instantly in your preferred currency." },
      ],
    },
    {
      label: "Buying gift cards",
      kicker: "Shop instantly",
      dark: true,
      steps: [
        { icon: ShoppingBag, title: "Select your desired gift card", body: "Browse the marketplace with live stock, filter by brand and country, and pick the denomination you need." },
        { icon: CreditCard, title: "Complete payment", body: "Pay from your funded wallet. Inventory is reserved atomically at checkout — a code can never be sold twice." },
        { icon: ShieldCheck, title: "Receive your gift card securely", body: "Codes stay encrypted until you reveal them. Every reveal is logged for your protection and ours." },
      ],
    },
  ];
  const safety = [
    { icon: Lock, title: "Encrypted at rest", body: "Gift card codes use AES-256-GCM encryption. They are masked everywhere except your secure reveal page." },
    { icon: FileCheck2, title: "Human verification", body: "No wallet is credited on submission alone — trades are only paid after staff verification and approval." },
    { icon: BellRing, title: "Status notifications", body: "You are notified at every step: submission, review, approval, payout and delivery." },
  ];
  return (
    <div>
      <section className="grain relative overflow-hidden border-b border-line bg-cream-light/80">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 top-24 size-[28rem] rounded-full bg-cream-dark/60 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <SectionTitle
            center
            kicker="How it works"
            title="A trading flow you can trust"
            description="Every trade follows the same transparent, auditable path — whether you're cashing out a gift card or buying one."
            accent
          />
          <div className="grid gap-6 lg:grid-cols-2">
            {flows.map((flow) => (
              <div key={flow.label} className={cn(
                "relative overflow-hidden rounded-[2rem] p-7 sm:p-9",
                flow.dark ? "!bg-ink text-cream shadow-lift" : "card-surface",
              )}>
                {flow.dark && (
                  <>
                    <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/20 blur-3xl" />
                    <div className="grain pointer-events-none absolute inset-0 opacity-25" />
                  </>
                )}
                <div className="relative">
                  <p className={cn(
                    "text-[0.68rem] font-bold uppercase tracking-[0.18em]",
                    flow.dark ? "text-primary" : "text-ink-muted",
                  )}>{flow.kicker}</p>
                  <h2 className={cn("mt-2 font-display text-2xl font-semibold", flow.dark ? "text-cream" : "text-ink")}>{flow.label}</h2>
                  <ol className="mt-8 space-y-8">
                    {flow.steps.map((s, i) => (
                      <li key={s.title} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <span className={cn(
                            "grid size-12 shrink-0 place-items-center rounded-2xl",
                            flow.dark ? "bg-primary text-white" : "bg-primary/10 text-primary",
                          )}><s.icon className="size-5.5" /></span>
                          {i < flow.steps.length - 1 && (
                            <span className={cn("mt-2 w-px flex-1", flow.dark ? "bg-cream/10" : "bg-line")} />
                          )}
                        </div>
                        <div>
                          <p className={cn("font-display text-lg font-semibold", flow.dark ? "text-cream" : "text-ink")}>
                            <span className={cn("mr-2 text-sm", flow.dark ? "text-cream/45" : "text-ink-muted")}>0{i + 1}</span>{s.title}
                          </p>
                          <p className={cn("mt-1.5 text-sm leading-relaxed", flow.dark ? "text-cream/65" : "text-ink-muted")}>{s.body}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-cream-light/60 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle center kicker="Safety" title="Why thousands trade here" accent />
          <div className="grid gap-5 md:grid-cols-3">
            {safety.map((s) => (
              <div key={s.title} className="card-surface group relative overflow-hidden p-7">
                <span className="pointer-events-none absolute -right-10 -top-12 size-28 rounded-full bg-primary/10 blur-2xl" />
                <span className="relative grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-transform group-hover:scale-105">
                  <s.icon className="size-5.5" />
                </span>
                <h3 className="relative mt-5 font-display text-xl font-semibold text-ink">{s.title}</h3>
                <p className="relative mt-2 text-sm leading-relaxed text-ink-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
