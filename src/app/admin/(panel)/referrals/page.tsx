import { desc, eq, sql } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { referrals, referralRewards, users } from "@/db/schema";
import { PageHeader, Card } from "@/components/ui";
import { formatDateTime, formatMoney } from "@/lib/core";

export const dynamic = "force-dynamic";
export const metadata = { title: "Referrals" };

export default async function ReferralsAdminPage() {
  await requireStaff();
  const [rows, rewards, stats] = await Promise.all([
    db.execute(sql`
      SELECT r.id, r.status, r.code, r.created_at, r.rewarded_at,
        ru.full_name AS referrer, rd.full_name AS referred, rd.email AS referred_email
      FROM referrals r
      JOIN users ru ON ru.id = r.referrer_id
      JOIN users rd ON rd.id = r.referred_id
      ORDER BY r.created_at DESC LIMIT 60
    `).then((r) => r.rows as { id: string; status: string; code: string; created_at: string; rewarded_at: string | null; referrer: string; referred: string; referred_email: string }[]),
    db.select({
      rw: referralRewards, referrerName: users.fullName,
    }).from(referralRewards)
      .innerJoin(users, eq(users.id, referralRewards.referrerId))
      .orderBy(desc(referralRewards.createdAt)).limit(30),
    db.execute(sql`
      SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'rewarded')::int AS rewarded
      FROM referrals
    `).then((r) => r.rows[0] as { total: number; rewarded: number }),
  ]);
  const totalPaid = rewards.reduce((s, r) => s + Number(r.rw.amount), 0);

  return (
    <div className="space-y-5">
      <PageHeader title="Referral programme" description="Rewards are credited only when referred users complete qualifying trades." />
      <div className="grid grid-cols-3 gap-4">
        <Card><p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Total referrals</p><p className="mt-2 font-display text-3xl font-semibold tabular text-ink">{stats.total}</p></Card>
        <Card><p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Rewarded</p><p className="mt-2 font-display text-3xl font-semibold tabular text-ink">{stats.rewarded}</p></Card>
        <Card><p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Rewards paid (recent)</p><p className="mt-2 font-display text-3xl font-semibold tabular text-success">{totalPaid.toLocaleString()}</p></Card>
      </div>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-[0.68rem] uppercase tracking-[0.12em] text-ink-muted">
                <th className="px-5 py-3.5 font-bold">Referrer</th>
                <th className="px-4 py-3.5 font-bold">Referred user</th>
                <th className="px-4 py-3.5 font-bold">Code</th>
                <th className="px-4 py-3.5 font-bold">Status</th>
                <th className="px-5 py-3.5 font-bold">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-cream/60">
                  <td className="px-5 py-3 font-semibold text-ink">{r.referrer}</td>
                  <td className="px-4 py-3"><p className="text-ink">{r.referred}</p><p className="text-xs text-ink-muted">{r.referred_email}</p></td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-soft">{r.code}</td>
                  <td className="px-4 py-3"><span className={`chip capitalize ${r.status === "rewarded" ? "bg-success-soft text-success" : "bg-cream-deep text-ink-muted"}`}>{r.status}</span></td>
                  <td className="px-5 py-3 text-xs text-ink-muted">{formatDateTime(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card>
        <h2 className="font-display text-lg font-semibold text-ink">Recent reward payouts</h2>
        <div className="mt-4 space-y-2.5">
          {rewards.length === 0 && <p className="text-sm text-ink-muted">No rewards yet.</p>}
          {rewards.map((r) => (
            <div key={r.rw.id} className="flex items-center justify-between text-sm">
              <span>
                <span className="font-semibold text-ink">{r.referrerName}</span>
                <span className="text-ink-muted"> · {r.rw.sourceReference}</span>
              </span>
              <span className="tabular font-bold text-success">+{formatMoney(r.rw.amount, r.rw.currencyCode)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
