import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/db";
import { supportTickets } from "@/db/schema";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui";
import { formatDateTime } from "@/lib/core";
import { LifeBuoy, Plus } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Support" };

export default async function SupportPage() {
  const user = await requireUser("/dashboard/support");
  const tickets = await db.select().from(supportTickets)
    .where(eq(supportTickets.userId, user.id)).orderBy(desc(supportTickets.updatedAt)).limit(40);

  return (
    <div>
      <PageHeader title="Support" description="Get help with trades, payments and your account."
        actions={<Link href="/dashboard/support/new" className="btn btn-primary"><Plus className="size-4" /> New ticket</Link>} />
      {tickets.length === 0 ? (
        <EmptyState title="No tickets yet" description="Our team usually responds within a few hours."
          action={<Link href="/dashboard/support/new" className="btn btn-primary"><LifeBuoy className="size-4" /> Open a ticket</Link>} />
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => (
            <Link key={t.id} href={`/dashboard/support/${t.reference}`} className="card-surface flex flex-wrap items-center gap-4 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lift">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-cream-dark text-ink"><LifeBuoy className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{t.subject}</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {t.reference} · {t.category.replace(/_/g, " ")} · {formatDateTime(t.updatedAt)}
                </p>
              </div>
              <StatusBadge status={t.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
