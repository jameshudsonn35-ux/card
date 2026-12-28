"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateCurrencyAction } from "@/actions/account";

export function CurrencySwitcher({
  current, currencies,
}: {
  current: string;
  currencies: { code: string; name: string; symbol: string }[];
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="flex flex-wrap gap-2">
      {currencies.map((c) => (
        <button
          key={c.code}
          disabled={pending}
          onClick={() => start(async () => {
            const res = await updateCurrencyAction(c.code);
            if (res.ok) {
              toast.success(`Display currency set to ${c.code}`);
              router.refresh();
            } else toast.error(res.error ?? "Could not update.");
          })}
          className={`chip px-3.5 py-2 text-xs transition-all ${current === c.code ? "bg-ink text-cream" : "bg-cream-deep text-ink-soft hover:bg-cream-dark"}`}
          title={c.name}
        >
          {c.symbol} {c.code}
        </button>
      ))}
    </div>
  );
}
