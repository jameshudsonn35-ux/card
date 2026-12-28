import { desc, eq, sql } from "drizzle-orm";
import { requireStaff, hasPerm } from "@/lib/auth";
import { db } from "@/db";
import { withdrawals, withdrawalBeneficiaries, users, countries } from "@/db/schema";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { Flag } from "@/components/brand";
import { WithdrawalActions } from "@/components/admin-forms";
import { formatDateTime, formatMoney } from "@/lib/core";

export const dynamic = "force-dynamic";
export const metadata = { title: "Withdrawals" };

export default async function WithdrawalsAdminPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const staff = await requireStaff(["withdrawals.view"]);
  const canApprove = hasPerm(staff.role, "withdrawals.approve");
  const canExecute = hasPerm(staff.role, "withdrawals.execute");
  const sp = await searchParams;
  const status = sp.status ?? "pending";

  const rows = await db.select({
    w: withdrawals, userName: users.fullName, userEmail: users.email,
    bank: withdrawalBeneficiaries.bankName, acc: withdrawalBeneficiaries.accountNumber,
    accName: withdrawalBeneficiaries.accountName, iso2: countries.iso2,
  }).from(withdrawals)
    .innerJoin(users, eq(users.id, withdrawals.userId))
    .leftJoin(withdrawalBeneficiaries, eq(withdrawalBeneficiaries.id, withdrawals.beneficiaryId))
    .leftJoin(countries, eq(countries.id, withdrawalBeneficiaries.countryId))
    .where(status === "all" ? sql`true` : eq(withdrawals.status, status as never))
    .orderBy(desc(withdrawals.createdAt)).limit(100);

  return (
    <div className="space-y-5">
      <PageHeader title="Withdrawal queue" description="Approve reviews and settle payouts. Rejections instantly release reserved funds via ledger reversal." />
      <div className="flex flex-wrap gap-2">
        {["pending", "approved", "successful", "rejected", "all"].map((s) => (
          <a key={s} href={`/admin/withdrawals?status=${s}`} className={`chip px-3.5 py-2 text-xs capitalize ${status === s ? "bg-ink text-cream" : "bg-cream-deep text-ink-soft"}`}>{s}</a>
        ))}
      </div>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-[0.68rem] uppercase tracking-[0.12em] text-ink-muted">
                <th className="px-5 py-3.5 font-bold">Reference</th>
                <th className="px-4 py-3.5 font-bold">Customer</th>
                <th className="px-4 py-3.5 font-bold">Beneficiary</th>
                <th className="px-4 py-3.5 font-bold text-right">Net payout</th>
                <th className="px-4 py-3.5 font-bold text-right">Fee</th>
                <th className="px-4 py-3.5 font-bold">Status</th>
                <th className="px-4 py-3.5 font-bold">Created</th>
                <th className="px-5 py-3.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {rows.map(({ w, userName, userEmail, bank, acc, accName, iso2 }) => (
                <tr key={w.id} className="hover:bg-cream/60">
                  <td className="px-5 py-3 font-mono text-xs font-bold text-ink">{w.reference}</td>
                  <td className="px-4 py-3"><p className="font-medium text-ink">{userName}</p><p className="text-xs text-ink-muted">{userEmail}</p></td>
                  <td className="px-4 py-3">
                    {bank ? (
                      <span className="flex items-center gap-1.5 text-xs text-ink-soft">
                        {iso2 && <Flag iso2={iso2} size="sm" />}{bank} · <span className="font-mono">{acc}</span> · {accName}
                      </span>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right tabular font-bold text-ink">{formatMoney(w.netAmount, w.currencyCode)}</td>
                  <td className="px-4 py-3 text-right tabular text-ink-soft">{w.feeAmount}</td>
                  <td className="px-4 py-3"><StatusBadge status={w.status} /></td>
                  <td className="px-4 py-3 text-xs text-ink-muted">{formatDateTime(w.createdAt)}</td>
                  <td className="px-5 py-3 text-right">
                    <WithdrawalActions id={w.id} status={w.status} canApprove={canApprove} canExecute={canExecute} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="py-10 text-center text-sm text-ink-muted">The queue is clear.</p>}
      </Card>
    </div>
  );
}
