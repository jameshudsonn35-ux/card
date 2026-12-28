import { desc, eq, sql } from "drizzle-orm";
import { requireStaff, hasPerm } from "@/lib/auth";
import { db } from "@/db";
import { deposits, users } from "@/db/schema";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { DepositActions } from "@/components/admin-forms";
import { formatDateTime, formatMoney } from "@/lib/core";

export const dynamic = "force-dynamic";
export const metadata = { title: "Deposits" };

export default async function DepositsAdminPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const staff = await requireStaff(["deposits.view"]);
  const canReconcile = hasPerm(staff.role, "deposits.reconcile");
  const sp = await searchParams;
  const status = sp.status ?? "pending";

  const rows = await db.select({
    d: deposits, userName: users.fullName, userEmail: users.email,
  }).from(deposits)
    .innerJoin(users, eq(users.id, deposits.userId))
    .where(status === "all" ? sql`true` : eq(deposits.status, status as never))
    .orderBy(desc(deposits.createdAt)).limit(100);

  return (
    <div className="space-y-5">
      <PageHeader title="Deposits" description="Confirm manual transfers; online deposits are credited after verified provider callbacks." />
      <div className="flex flex-wrap gap-2">
        {["pending", "successful", "failed", "all"].map((s) => (
          <a key={s} href={`/admin/deposits?status=${s}`} className={`chip px-3.5 py-2 text-xs capitalize ${status === s ? "bg-ink text-cream" : "bg-cream-deep text-ink-soft"}`}>{s}</a>
        ))}
      </div>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-[0.68rem] uppercase tracking-[0.12em] text-ink-muted">
                <th className="px-5 py-3.5 font-bold">Reference</th>
                <th className="px-4 py-3.5 font-bold">Customer</th>
                <th className="px-4 py-3.5 font-bold text-right">Amount</th>
                <th className="px-4 py-3.5 font-bold">Provider</th>
                <th className="px-4 py-3.5 font-bold">Status</th>
                <th className="px-4 py-3.5 font-bold">Created</th>
                <th className="px-5 py-3.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {rows.map(({ d, userName, userEmail }) => (
                <tr key={d.id} className="hover:bg-cream/60">
                  <td className="px-5 py-3 font-mono text-xs font-bold text-ink">{d.reference}</td>
                  <td className="px-4 py-3"><p className="font-medium text-ink">{userName}</p><p className="text-xs text-ink-muted">{userEmail}</p></td>
                  <td className="px-4 py-3 text-right tabular font-bold text-ink">{formatMoney(d.amount, d.currencyCode)}</td>
                  <td className="px-4 py-3 text-xs capitalize text-ink-soft">{d.provider}</td>
                  <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
                  <td className="px-4 py-3 text-xs text-ink-muted">{formatDateTime(d.createdAt)}</td>
                  <td className="px-5 py-3 text-right">
                    {canReconcile && d.status === "pending"
                      ? <DepositActions id={d.id} canConfirm={d.provider === "manual"} />
                      : <span className="text-xs text-ink-muted">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="py-10 text-center text-sm text-ink-muted">No deposits in this view.</p>}
      </Card>
    </div>
  );
}
