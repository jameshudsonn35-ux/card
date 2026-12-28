import Link from "next/link";
import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { users, countries, wallets } from "@/db/schema";
import { PageHeader, StatusBadge, Card } from "@/components/ui";
import { Flag } from "@/components/brand";
import { UserActions, RoleSelect } from "@/components/admin-forms";
import { formatDateTime } from "@/lib/core";

export const dynamic = "force-dynamic";
export const metadata = { title: "Users" };

export default async function UsersAdminPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const staff = await requireStaff(["users.view"]);
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();

  const where = q
    ? or(ilike(users.fullName, `%${q}%`), ilike(users.email, `%${q}%`), ilike(users.phone, `%${q}%`))
    : sql`true`;

  const rows = await db.select({
    u: users, countryName: countries.name, iso2: countries.iso2,
  }).from(users)
    .leftJoin(countries, eq(countries.id, users.countryId))
    .where(where)
    .orderBy(desc(users.createdAt)).limit(100);

  const walletRows = await db.select({
    userId: wallets.userId, currency: wallets.currencyCode, balance: wallets.balance,
  }).from(wallets);
  const walletMap = new Map<string, string[]>();
  for (const w of walletRows) {
    walletMap.set(w.userId, [...(walletMap.get(w.userId) ?? []), `${w.currency} ${Number(w.balance).toLocaleString()}`]);
  }

  return (
    <div className="space-y-5">
      <PageHeader title="User management" description="Search, review and manage customer accounts." />
      <form className="flex gap-2">
        <input name="q" defaultValue={q} className="input-field max-w-md" placeholder="Search name, email or phone…" />
        <button className="btn btn-primary">Search</button>
      </form>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-[0.68rem] uppercase tracking-[0.12em] text-ink-muted">
                <th className="px-5 py-3.5 font-bold">User</th>
                <th className="px-4 py-3.5 font-bold">Country</th>
                <th className="px-4 py-3.5 font-bold">Wallet</th>
                <th className="px-4 py-3.5 font-bold">Role</th>
                <th className="px-4 py-3.5 font-bold">Status</th>
                <th className="px-4 py-3.5 font-bold">Joined</th>
                <th className="px-5 py-3.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {rows.map(({ u, countryName, iso2 }) => (
                <tr key={u.id} className="hover:bg-cream/60">
                  <td className="px-5 py-3.5">
                    <Link href={`/admin/users/${u.id}`} className="font-semibold text-ink hover:underline">{u.fullName}</Link>
                    <p className="text-xs text-ink-muted">{u.email}</p>
                  </td>
                  <td className="px-4 py-3.5">{iso2 ? <span className="flex items-center gap-1.5 text-ink-soft"><Flag iso2={iso2} size="sm" />{countryName}</span> : "—"}</td>
                  <td className="px-4 py-3.5 text-xs tabular text-ink-soft">{(walletMap.get(u.id) ?? ["—"]).join(" · ")}</td>
                  <td className="px-4 py-3.5"><RoleSelect id={u.id} role={u.role} isSuper={staff.role === "super_admin"} /></td>
                  <td className="px-4 py-3.5"><StatusBadge status={u.status} /></td>
                  <td className="px-4 py-3.5 text-xs text-ink-muted">{formatDateTime(u.createdAt)}</td>
                  <td className="px-5 py-3.5 text-right"><UserActions id={u.id} status={u.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="py-10 text-center text-sm text-ink-muted">No users found.</p>}
      </Card>
    </div>
  );
}
