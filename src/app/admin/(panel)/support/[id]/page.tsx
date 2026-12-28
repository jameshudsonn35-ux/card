import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { supportTickets, supportTicketMessages, users } from "@/db/schema";
import { Card, StatusBadge } from "@/components/ui";
import { StaffTicketReply } from "@/components/admin-forms";
import { formatDateTime } from "@/lib/core";

export const dynamic = "force-dynamic";

export default async function SupportTicketAdminPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["support.manage"]);
  const { id } = await params;
  const [row] = await db.select({
    t: supportTickets, userName: users.fullName, userEmail: users.email,
  }).from(supportTickets)
    .innerJoin(users, eq(users.id, supportTickets.userId))
    .where(eq(supportTickets.id, id)).limit(1);
  if (!row) notFound();

  const messages = await db.select({
    m: supportTicketMessages, authorName: users.fullName,
  }).from(supportTicketMessages)
    .innerJoin(users, eq(users.id, supportTicketMessages.authorId))
    .where(eq(supportTicketMessages.ticketId, id))
    .orderBy(asc(supportTicketMessages.createdAt));

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/admin/support" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" /> All tickets
      </Link>
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold text-ink">{row.t.subject}</h1>
            <p className="mt-1 text-sm text-ink-muted">
              {row.t.reference} · {row.userName} ({row.userEmail}) · {row.t.category.replace(/_/g, " ")}
              {row.t.relatedReference && <> · ref <code className="font-mono">{row.t.relatedReference}</code></>}
            </p>
          </div>
          <StatusBadge status={row.t.status} />
        </div>
      </Card>
      <div className="space-y-3">
        {messages.map(({ m, authorName }) => (
          <div key={m.id} className={`flex ${m.isStaff ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl p-4 ${m.isInternal ? "border-2 border-dashed border-warning bg-warning-soft" : m.isStaff ? "rounded-tr-sm bg-ink text-cream" : "rounded-tl-sm bg-cream-deep"}`}>
              <p className={`text-[0.68rem] font-bold uppercase tracking-wide ${m.isStaff && !m.isInternal ? "text-cream/50" : "text-ink-muted"}`}>
                {m.isStaff ? `${authorName} · Staff` : authorName} {m.isInternal && "· INTERNAL"} · {formatDateTime(m.createdAt)}
              </p>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">{m.body}</p>
            </div>
          </div>
        ))}
      </div>
      <Card>
        <StaffTicketReply ticketId={row.t.id} status={row.t.status} />
      </Card>
    </div>
  );
}
