import { requireUser } from "@/lib/auth";
import { getUserActivity } from "@/lib/data";
import { PageHeader, EmptyState } from "@/components/ui";
import { ActivityList } from "@/components/activity";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: "Transactions" };

export default async function TransactionsPage() {
  const user = await requireUser("/dashboard/transactions");
  const activity = await getUserActivity(user.id, 40);
  return (
    <div>
      <PageHeader title="Transactions" description="Every trade, deposit and withdrawal on your account." />
      {activity.length === 0 ? (
        <EmptyState title="Nothing here yet" description="Your activity will appear as soon as you trade."
          action={<Link href="/dashboard/buy" className="btn btn-primary">Start trading</Link>} />
      ) : (
        <ActivityList items={activity} />
      )}
    </div>
  );
}
