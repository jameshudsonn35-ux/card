import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Landmark, Wallet } from "lucide-react";
import type { ActivityItem } from "@/lib/data";
import { BrandMark } from "@/components/brand";
import { StatusBadge } from "@/components/ui";
import { formatDateTime, formatMoney } from "@/lib/core";

function KindIcon({ kind }: { kind: ActivityItem["kind"] }) {
  const map = {
    sell: { icon: ArrowUpRight, cls: "bg-success-soft text-success" },
    buy: { icon: ArrowDownLeft, cls: "bg-info-soft text-info" },
    deposit: { icon: Wallet, cls: "bg-cream-dark text-ink" },
    withdrawal: { icon: Landmark, cls: "bg-warning-soft text-warning" },
  } as const;
  const { icon: Icon, cls } = map[kind];
  return <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${cls}`}><Icon className="size-4.5" /></span>;
}

export function ActivityList({ items }: { items: ActivityItem[] }) {
  return (
    <div className="space-y-2.5">
      {items.map((item) => (
        <Link
          key={`${item.kind}-${item.reference}`}
          href={`/dashboard/transactions/${item.reference}`}
          className="card-surface grid grid-cols-[auto_1fr] gap-3 p-4 transition-all hover:-translate-y-0.5 hover:shadow-lift sm:flex sm:items-center sm:gap-4"
        >
          {item.brandName ? (
            <BrandMark
              name={item.brandName}
              color={item.brandColor ?? "#191916"}
              textColor={item.brandText ?? "#fff"}
              imageUrl={item.brandImageUrl}
              size="sm"
              fallbackLabel="initials"
              className="!bg-cream-deep !text-ink"
            />
          ) : (
            <KindIcon kind={item.kind} />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
            <p className="text-xs text-ink-muted">{item.reference} · {formatDateTime(item.date)}</p>
          </div>
          <div className="col-start-2 flex items-center justify-between gap-3 sm:block sm:text-right">
            <p className="tabular text-sm font-bold text-ink">
              {item.kind === "buy" || item.kind === "withdrawal" ? "−" : "+"}
              {formatMoney(item.amount, item.currency)}
            </p>
            <StatusBadge status={item.status} className="mt-1" />
          </div>
        </Link>
      ))}
    </div>
  );
}
