import { desc, eq, inArray } from "drizzle-orm";
import { requireStaff, permissionsForRole } from "@/lib/auth";
import { db } from "@/db";
import { users } from "@/db/schema";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { RoleSelect } from "@/components/admin-forms";
import { formatDateTime } from "@/lib/core";
import { ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Staff & Roles" };

const ROLE_DESCRIPTIONS: Record<string, string> = {
  super_admin: "Full unrestricted access to every module.",
  admin: "Operations: users, catalog, rates, orders, content and reports.",
  verifier: "Gift card verification queue only — no financial access.",
  finance: "Deposits, withdrawals and financial reports. Approval and payout are separate permissions.",
  support: "Support tickets and read-only user lookups.",
  auditor: "Read-only access to audit logs and reports.",
};

export default async function StaffAdminPage() {
  const staff = await requireStaff();
  if (!["super_admin", "admin"].includes(staff.role)) {
    return <PageHeader title="Staff & roles" description="Administrator access required." />;
  }
  const staffRows = await db.select().from(users)
    .where(inArray(users.role, ["super_admin", "admin", "support", "finance", "verifier", "auditor"]))
    .orderBy(desc(users.createdAt));

  return (
    <div className="space-y-5">
      <PageHeader title="Staff & roles" description="Least-privilege access. Role changes are recorded in the audit log." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Object.entries(ROLE_DESCRIPTIONS).map(([role, description]) => (
          <Card key={role}>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="size-5 text-ink" />
              <h3 className="font-display text-lg font-semibold capitalize text-ink">{role.replace(/_/g, " ")}</h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(permissionsForRole(role).slice(0, 4)).map((p) => (
                <span key={p} className="chip bg-cream-deep font-mono text-[0.62rem] text-ink-soft">{p}</span>
              ))}
              {(permissionsForRole(role).length > 4) && (
                <span className="chip bg-cream-deep text-[0.62rem] text-ink-muted">+{permissionsForRole(role).length - 4} more</span>
              )}
            </div>
          </Card>
        ))}
      </div>
      <Card className="overflow-hidden p-0">
        <div className="border-b border-line px-5 py-4"><h2 className="font-display text-lg font-semibold text-ink">Staff accounts</h2></div>
        <div className="divide-y divide-line/70">
          {staffRows.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <span className="grid size-10 place-items-center rounded-xl bg-ink text-xs font-bold text-cream">
                {s.fullName.split(" ").map((w) => w[0]).slice(0, 2).join("")}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{s.fullName}</p>
                <p className="text-xs text-ink-muted">{s.email} · joined {formatDateTime(s.createdAt)}</p>
              </div>
              <StatusBadge status={s.status} />
              <RoleSelect id={s.id} role={s.role} isSuper={staff.role === "super_admin"} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
