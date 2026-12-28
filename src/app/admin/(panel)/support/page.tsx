import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { supportTickets, users } from "@/db/schema";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { formatDateTime } from "@/lib/core";
import { LifeBuoy } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Support Tickets" };

export default async function SupportAdminPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireStaff(["support.manage"]);
  const sp = await searchParams;
  const status = sp.status ?? "open";
  const rows = await db.select({
    t: supportTickets, userName: users.fullName, userEmail: users.email, agentName: users.fullName,
  }).from(supportTickets)
    .innerJoin(users, eq(users.id, supportTickets.userId))
    .where(status === "all" ? sql`true` : eq(supportTickets.status, status as never))
    .orderBy(desc(supportTickets.updatedAt)).limit(100);

  return (
    <div className="space-y-5">
      <PageHeader title="Support tickets" description="Reply, assign, and resolve customer issues. Internal notes stay hidden from customers." />
      <div className="flex flex-wrap gap-2">
        {["open", "waiting_user", "in_progress", "resolved", "all"].map((s) => (
          <a key={s} href={`/admin/support?status=${s}`} className={`chip px-3.5 py-2 text-xs capitalize ${status === s ? "bg-ink text-cream" : "bg-cream-deep text-ink-soft"}`}>{s.replace(/_/g, " ")}</a>
        ))}
      </div>
      <div className="space-y-3">
        {rows.length === 0 && <Card><p className="py-8 text-center text-sm text-ink-muted">No tickets in this view.</p></Card>}
        {rows.map(({ t, userName, userEmail }) => (
          <Link key={t.id} href={`/admin/support/${t.id}`} className="card-surface flex flex-wrap items-center gap-4 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lift">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-cream-dark text-ink"><LifeBuoy className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{t.subject}</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {t.reference} · {userName} ({userEmail}) · {t.category.replace(/_/g, " ")} · {formatDateTime(t.updatedAt)}
              </p>
            </div>
            <StatusBadge status={t.status} />
          </Link>
        ))}
      </div>
    </div>
  );
}
