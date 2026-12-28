import clsx from "clsx";
import type { ReactNode } from "react";
import { ArrowRight, Inbox } from "lucide-react";

export function cn(...args: Parameters<typeof clsx>) { return clsx(...args); }

// ---------- Status badge ----------
const STATUS_STYLE: Record<string, string> = {
  pending: "bg-warning-soft text-warning",
  processing: "bg-info-soft text-info",
  under_review: "bg-info-soft text-info",
  verification: "bg-info-soft text-info",
  awaiting_info: "bg-warning-soft text-warning",
  assigned: "bg-info-soft text-info",
  in_progress: "bg-info-soft text-info",
  waiting_user: "bg-warning-soft text-warning",
  submitted: "bg-warning-soft text-warning",
  open: "bg-warning-soft text-warning",
  successful: "bg-success-soft text-success",
  approved: "bg-success-soft text-success",
  fulfilled: "bg-success-soft text-success",
  completed: "bg-success-soft text-success",
  resolved: "bg-success-soft text-success",
  paid: "bg-success-soft text-success",
  active: "bg-success-soft text-success",
  available: "bg-success-soft text-success",
  rewarded: "bg-success-soft text-success",
  failed: "bg-danger-soft text-danger",
  rejected: "bg-danger-soft text-danger",
  cancelled: "bg-danger-soft text-danger",
  reversed: "bg-danger-soft text-danger",
  refunded: "bg-danger-soft text-danger",
  suspended: "bg-danger-soft text-danger",
  closed: "bg-cream-deep text-ink-muted",
  disabled: "bg-cream-deep text-ink-muted",
  expired: "bg-cream-deep text-ink-muted",
  sold: "bg-cream-deep text-ink-muted",
  reserved: "bg-warning-soft text-warning",
  draft: "bg-cream-deep text-ink-muted",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn("chip capitalize", STATUS_STYLE[status] ?? "bg-cream-deep text-ink-muted", className)}>
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {status.replace(/_/g, " ")}
    </span>
  );
}

// ---------- Cards & layout ----------
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("card-surface p-5 sm:p-6", className)}>{children}</div>;
}

export function DarkPanel({
  children, className, contentClassName,
}: {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-ink text-cream", className)}>
      <div className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full bg-primary/20 blur-3xl" />
      <div className="grain pointer-events-none absolute inset-0 opacity-25" />
      <div className={cn("relative", contentClassName)}>{children}</div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({
  kicker, title, description, center, accent,
}: {
  kicker?: string;
  title: string;
  description?: string;
  center?: boolean;
  accent?: boolean;
}) {
  return (
    <div className={cn("mb-10 max-w-2xl", center && "mx-auto text-center")}>
      {kicker && (
        <p className={cn(
          "mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-ink-muted",
          center ? "justify-center" : "justify-start",
        )}>
          {accent && <span className="h-px w-5 rounded-full bg-primary" />}
          {kicker}
          {accent && <span className="h-px w-5 rounded-full bg-primary" />}
        </p>
      )}
      <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-[2.6rem]">
        {accent ? (
          <span className={cn(
            "relative inline-block pb-3 after:absolute after:-bottom-0 after:h-1 after:w-12 after:rounded-full after:bg-primary",
            center ? "after:left-1/2 after:-translate-x-1/2" : "after:left-0",
          )}>
            {title}
          </span>
        ) : title}
      </h2>
      {description && <p className="mt-4 text-[0.95rem] leading-relaxed text-ink-muted">{description}</p>}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-cream-light px-6 py-14 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-cream-dark text-ink">
        <Inbox className="size-6" />
      </div>
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, trend }: { label: string; value: string; hint?: string; trend?: "up" | "down" }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-muted">{label}</p>
      <p className={cn("mt-2 font-display text-3xl font-semibold tabular tracking-tight",
        trend === "up" ? "text-success" : trend === "down" ? "text-danger" : "text-ink")}>{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

export function ArrowLink({ href, children, dark }: { href: string; children: ReactNode; dark?: boolean }) {
  return (
    <a href={href} className={cn(
      "group inline-flex items-center gap-1.5 text-sm font-semibold transition-colors",
      dark ? "text-cream hover:text-cream-dark" : "text-ink hover:text-ink-soft",
    )}>
      {children}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
    </a>
  );
}
