import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireStaff } from "@/lib/auth";
import { PageHeader, Card } from "@/components/ui";
import { VolumeChart, CategoryBarChart, SignupsChart } from "@/components/admin-charts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin Overview" };

export default async function AdminOverviewPage() {
  const staff = await requireStaff();

  const [
    userStats, sellStats, buyStats, depStats, wdStats,
    volumeSeries, categoryPerf, signupSeries, recentActivity,
  ] = await Promise.all([
    db.execute(sql`
      SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'active')::int AS active,
        COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '7 days')::int AS new_week
      FROM users WHERE role = 'customer'
    `).then((r) => r.rows[0] as { total: number; active: number; new_week: number }),
    db.execute(sql`
      SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status IN ('submitted','under_review','verification','awaiting_info'))::int AS pending,
        COALESCE(SUM(amount) FILTER (WHERE status IN ('approved','completed')),0)::text AS volume
      FROM sell_orders
    `).then((r) => r.rows[0] as { total: number; pending: number; volume: string }),
    db.execute(sql`
      SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
        COALESCE(SUM(total_amount) FILTER (WHERE status = 'fulfilled'),0)::text AS volume
      FROM buy_orders
    `).then((r) => r.rows[0] as { total: number; pending: number; volume: string }),
    db.execute(sql`
      SELECT COUNT(*) FILTER (WHERE status = 'successful')::int AS successful,
        COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
        COALESCE(SUM(amount) FILTER (WHERE status = 'successful'),0)::text AS volume
      FROM deposits
    `).then((r) => r.rows[0] as { successful: number; pending: number; volume: string }),
    db.execute(sql`
      SELECT COUNT(*) FILTER (WHERE status IN ('pending','under_review','approved','processing'))::int AS pending,
        COALESCE(SUM(net_amount) FILTER (WHERE status = 'successful'),0)::text AS volume
      FROM withdrawals
    `).then((r) => r.rows[0] as { pending: number; volume: string }),
    db.execute(sql`
      SELECT d.day::date AS day,
        COALESCE(s.vol, 0)::float AS sell, COALESCE(b.vol, 0)::float AS buy
      FROM generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, '1 day') d(day)
      LEFT JOIN (
        SELECT created_at::date AS day, SUM(amount) AS vol FROM sell_orders
        WHERE status IN ('approved','completed') GROUP BY 1
      ) s ON s.day = d.day
      LEFT JOIN (
        SELECT created_at::date AS day, SUM(total_amount) AS vol FROM buy_orders
        WHERE status = 'fulfilled' GROUP BY 1
      ) b ON b.day = d.day
      ORDER BY d.day
    `).then((r) => r.rows as { day: string; sell: number; buy: number }[]),
    db.execute(sql`
      SELECT gc.name, COALESCE(SUM(s.amount),0)::float AS volume
      FROM sell_orders s
      JOIN gift_card_brands b ON b.id = s.brand_id
      JOIN gift_card_categories gc ON gc.id = b.category_id
      WHERE s.status IN ('approved','completed')
      GROUP BY gc.name ORDER BY volume DESC LIMIT 6
    `).then((r) => r.rows as { name: string; volume: number }[]),
    db.execute(sql`
      SELECT d.day::date AS day, COALESCE(u.count,0)::int AS users
      FROM generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, '1 day') d(day)
      LEFT JOIN (
        SELECT created_at::date AS day, COUNT(*) AS count FROM users WHERE role = 'customer' GROUP BY 1
      ) u ON u.day = d.day ORDER BY d.day
    `).then((r) => r.rows as { day: string; users: number }[]),
    db.execute(sql`
      SELECT a.action, a.entity, a.created_at, u.full_name AS actor
      FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
      ORDER BY a.created_at DESC LIMIT 8
    `).then((r) => r.rows as { action: string; entity: string; created_at: string; actor: string | null }[]),
  ]);

  const cards = [
    { label: "Total users", value: userStats.total, hint: `${userStats.new_week} new this week` },
    { label: "Active users", value: userStats.active, hint: "Excludes suspended" },
    { label: "Sell orders", value: sellStats.total, hint: `${sellStats.pending} awaiting review` },
    { label: "Buy orders", value: buyStats.total, hint: `${buyStats.pending} pending` },
    { label: "Pending withdrawals", value: wdStats.pending, hint: "Finance queue" },
    { label: "Successful deposits", value: depStats.successful, hint: `${depStats.pending} pending` },
  ];

  const chartData = volumeSeries.map((d) => ({
    day: new Date(d.day).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
    sell: d.sell, buy: d.buy,
  }));
  const signupData = signupSeries.map((d) => ({
    day: new Date(d.day).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
    users: d.users,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title={`Good ${new Date().getHours() < 12 ? "morning" : "afternoon"}, ${staff.fullName.split(" ")[0]}`}
        description="Platform performance across trading, payments and growth — live from the database." />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => (
          <Card key={c.label} className="p-4">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink-muted">{c.label}</p>
            <p className="mt-2 font-display text-3xl font-semibold tabular text-ink">{c.value}</p>
            <p className="mt-1 text-[0.7rem] text-ink-muted">{c.hint}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-display text-lg font-semibold text-ink">Trading volume (14 days)</h2>
          <VolumeChart data={chartData} />
        </Card>
        <Card>
          <h2 className="mb-4 font-display text-lg font-semibold text-ink">New registrations</h2>
          <SignupsChart data={signupData} />
        </Card>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-display text-lg font-semibold text-ink">Category performance</h2>
          {categoryPerf.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-muted">No completed sell volume yet.</p>
          ) : (
            <CategoryBarChart data={categoryPerf} />
          )}
        </Card>
        <Card>
          <h2 className="mb-4 font-display text-lg font-semibold text-ink">Recent staff activity</h2>
          <div className="space-y-3">
            {recentActivity.length === 0 && <p className="py-6 text-center text-sm text-ink-muted">No activity recorded yet.</p>}
            {recentActivity.map((a, i) => (
              <div key={i} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="font-semibold text-ink">{a.actor ?? "System"}</span>
                  <span className="text-ink-muted"> · {a.action} · {a.entity}</span>
                </span>
                <span className="shrink-0 text-xs text-ink-muted">{new Date(a.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
