import { desc, eq } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { auditLogs, users } from "@/db/schema";
import { PageHeader, Card } from "@/components/ui";
import { formatDateTime } from "@/lib/core";

export const dynamic = "force-dynamic";
export const metadata = { title: "Audit Logs" };

export default async function AuditAdminPage() {
  await requireStaff(["audit.view"]);
  const rows = await db.select({
    a: auditLogs, actorName: users.fullName,
  }).from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .orderBy(desc(auditLogs.createdAt)).limit(150);

  return (
    <div className="space-y-5">
      <PageHeader title="Audit logs" description="Immutable record of every sensitive staff action." />
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-[0.68rem] uppercase tracking-[0.12em] text-ink-muted">
                <th className="px-5 py-3.5 font-bold">Actor</th>
                <th className="px-4 py-3.5 font-bold">Action</th>
                <th className="px-4 py-3.5 font-bold">Entity</th>
                <th className="px-5 py-3.5 font-bold text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {rows.map(({ a, actorName }) => (
                <tr key={a.id} className="hover:bg-cream/60">
                  <td className="px-5 py-3 font-semibold text-ink">{actorName ?? "System"}</td>
                  <td className="px-4 py-3"><span className="chip bg-cream-deep font-mono text-[0.65rem] text-ink-soft">{a.action}</span></td>
                  <td className="px-4 py-3 text-xs text-ink-muted">{a.entity}{a.entityId ? ` · ${a.entityId.slice(0, 8)}…` : ""}</td>
                  <td className="px-5 py-3 text-right text-xs text-ink-muted">{formatDateTime(a.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="py-10 text-center text-sm text-ink-muted">No audit entries yet.</p>}
      </Card>
    </div>
  );
}
