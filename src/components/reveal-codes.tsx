"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Copy, Eye, Loader2, ShieldCheck } from "lucide-react";
import { revealBuyOrderAction } from "@/actions/trade";

type Item = { code: string; pin: string | null; denomination: string; currency: string };

export function RevealCodesButton({ reference }: { reference: string }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [pending, start] = useTransition();

  if (items) {
    return (
      <div className="space-y-3">
        {items.map((item, i) => (
          <div key={i} className="rounded-2xl border border-line bg-ink p-5 text-cream">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-cream/50">
                {item.currency} {Number(item.denomination).toLocaleString()} gift card
              </p>
              <ShieldCheck className="size-4 text-success" />
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-cream/10 px-4 py-3">
              <code className="break-all font-mono text-lg font-bold tracking-wider">{item.code}</code>
              <button
                onClick={() => { navigator.clipboard?.writeText(item.code); toast.success("Code copied"); }}
                className="grid size-9 shrink-0 place-items-center rounded-lg bg-cream/10 transition-colors hover:bg-cream/20"
                aria-label="Copy code"
              >
                <Copy className="size-4" />
              </button>
            </div>
            {item.pin && (
              <p className="mt-2 text-sm text-cream/70">PIN: <code className="font-mono font-bold">{item.pin}</code></p>
            )}
          </div>
        ))}
        <p className="text-xs leading-relaxed text-ink-muted">
          Keep these codes private. Every reveal is logged for your protection.
        </p>
      </div>
    );
  }

  return (
    <button
      disabled={pending}
      className="btn btn-primary w-full py-3.5"
      onClick={() => {
        start(async () => {
          const res = await revealBuyOrderAction(reference);
          if (res.ok) setItems(res.items);
          else toast.error(res.error ?? "Could not reveal codes.");
        });
      }}
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Eye className="size-4" />}
      Reveal my gift card code{"" /* codes load over authenticated action */}
    </button>
  );
}
