import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { PageHeader, EmptyState } from "@/components/ui";
import { markNotificationReadAction, markAllNotificationsReadAction } from "@/actions/account";
import { formatDateTime } from "@/lib/core";
import { Bell, CheckCheck } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requireUser("/dashboard/notifications");
  const items = await db.select().from(notifications)
    .where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(60);

  return (
    <div>
      <PageHeader title="Notifications" description="Trade updates, payouts, security alerts and announcements."
        actions={items.some((n) => !n.readAt) ? (
          <form action={markAllNotificationsReadAction}>
            <button className="btn btn-outline"><CheckCheck className="size-4" /> Mark all read</button>
          </form>
        ) : undefined} />
      {items.length === 0 ? (
        <EmptyState title="All quiet" description="You'll be notified about trades, payouts and account activity." />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <form key={n.id} action={markNotificationReadAction.bind(null, n.id)}>
              <button className={`card-surface flex w-full items-start gap-4 p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-lift ${!n.readAt ? "border-l-4 border-l-ink" : "opacity-70"}`}>
                <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ${!n.readAt ? "bg-ink text-cream" : "bg-cream-deep text-ink-muted"}`}>
                  <Bell className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{n.title}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-ink-muted">{n.body}</span>
                  <span className="mt-1 block text-[0.68rem] text-ink-muted">{formatDateTime(n.createdAt)}</span>
                </span>
                {!n.readAt && <span className="chip bg-ink text-cream">New</span>}
              </button>
            </form>
          ))}
        </div>
      )}
    </div>
  );
}
