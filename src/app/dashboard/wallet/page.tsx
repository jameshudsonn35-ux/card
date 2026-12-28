import { requireUser } from "@/lib/auth";
import { getWalletBalance, getWalletTotals } from "@/lib/fin";
import { getUserActivity } from "@/lib/data";
import { getAvailablePaymentMethods } from "@/lib/payment-provider-config";
import { WalletOverview } from "@/components/wallet-overview";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Wallet" };

export default async function WalletPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser("/dashboard/wallet");
  const [params, balance, totals, activity, paymentMethods] = await Promise.all([
    searchParams,
    getWalletBalance(user.id, user.preferredCurrency),
    getWalletTotals(user.id, user.preferredCurrency),
    getUserActivity(user.id, 8),
    getAvailablePaymentMethods(user.preferredCurrency),
  ]);
  const depositReturnReference = [params.deposit, params.reference, params.trxref].find(
    (value): value is string => typeof value === "string" && /^DEP-[A-Z0-9]{1,20}$/.test(value),
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Wallet" description="Fund your wallet to buy cards instantly. Balances are backed by a double-entry ledger." />
      <WalletOverview
        balance={balance}
        pending={totals.pending}
        totalEarnings={totals.totalCredited}
        currency={user.preferredCurrency}
        activity={activity}
        paymentMethods={paymentMethods}
        depositReturnReference={depositReturnReference}
      />
    </div>
  );
}
