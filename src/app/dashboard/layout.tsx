import { redirect } from "next/navigation";
import { desc, eq, and, isNull, sql } from "drizzle-orm";
import { DashboardShell } from "@/components/dashboard-shell";
import { getSessionUser, isStaffRole } from "@/lib/auth";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { getWalletBalance } from "@/lib/fin";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard");
  if (isStaffRole(user.role)) redirect("/admin");

  const [unread, recentNotifications, walletBalance] = await Promise.all([
    db.select({ count: sql<number>`COUNT(*)::int` }).from(notifications)
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt))),
    db.select({
      id: notifications.id,
      title: notifications.title,
      body: notifications.body,
      readAt: notifications.readAt,
      createdAt: notifications.createdAt,
    }).from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(5),
    getWalletBalance(user.id, user.preferredCurrency),
  ]);

  return (
    <DashboardShell
      user={{ fullName: user.fullName, email: user.email, preferredCurrency: user.preferredCurrency }}
      unreadCount={unread[0]?.count ?? 0}
      notifications={recentNotifications}
      walletBalance={walletBalance}
    >
      {children}
    </DashboardShell>
  );
}
