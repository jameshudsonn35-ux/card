import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/db";
import { supportTickets, supportTicketMessages, users } from "@/db/schema";
import { replyTicketAction } from "@/actions/account";
import { Card, StatusBadge } from "@/components/ui";
import { formatDateTime } from "@/lib/core";
import { TicketReplyForm } from "@/components/ticket-reply";

export const dynamic = "force-dynamic";

export default async function TicketDetailPage({ params }: { params: Promise<{ reference: string }> }) {
  const user = await requireUser("/dashboard/support");
  const { reference } = await params;
  const [ticket] = await db.select().from(supportTickets).where(eq(supportTickets.reference, reference)).limit(1);
  if (!ticket || ticket.userId !== user.id) notFound();

  const messages = await db.select({
    m: supportTicketMessages, authorName: users.fullName,
  }).from(supportTicketMessages)
    .innerJoin(users, eq(users.id, supportTicketMessages.authorId))
    .where(eq(supportTicketMessages.ticketId, ticket.id))
    .orderBy(asc(supportTicketMessages.createdAt));

  const visible = messages.filter((m) => !m.m.isInternal);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/dashboard/support" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" /> All tickets
      </Link>
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold text-ink">{ticket.subject}</h1>
            <p className="mt-1 text-sm text-ink-muted">
              {ticket.reference} · {ticket.category.replace(/_/g, " ")}
              {ticket.relatedReference && <> · ref <code className="font-mono">{ticket.relatedReference}</code></>}
            </p>
          </div>
          <StatusBadge status={ticket.status} />
        </div>
      </Card>
      <div className="space-y-3">
        {visible.map(({ m, authorName }) => (
          <div key={m.id} className={`flex ${m.isStaff ? "justify-start" : "justify-end"}`}>
            <div className={`max-w-[85%] rounded-2xl p-4 sm:max-w-[70%] ${m.isStaff ? "rounded-tl-sm bg-cream-deep" : "rounded-tr-sm bg-ink text-cream"}`}>
              <p className={`text-[0.68rem] font-bold uppercase tracking-wide ${m.isStaff ? "text-ink-muted" : "text-cream/50"}`}>
                {m.isStaff ? `${authorName} · Support` : "You"} · {formatDateTime(m.createdAt)}
              </p>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">{m.body}</p>
            </div>
          </div>
        ))}
      </div>
      {ticket.status !== "closed" ? (
        <Card>
          <TicketReplyForm reference={ticket.reference} />
        </Card>
      ) : (
        <p className="rounded-2xl bg-cream-deep px-5 py-4 text-center text-sm font-medium text-ink-muted">
          This ticket is closed. Open a new ticket if you need more help.
        </p>
      )}
    </div>
  );
}
