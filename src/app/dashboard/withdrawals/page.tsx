import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/db";
import { withdrawals, withdrawalBeneficiaries, countries } from "@/db/schema";
import { getWalletBalance } from "@/lib/fin";
import { getSetting } from "@/lib/quotes";
import { PageHeader, Card, StatusBadge, EmptyState } from "@/components/ui";
import { WithdrawalRequestForm, AddBeneficiaryForm, RemoveBeneficiaryButton } from "@/components/wallet-forms";
import { Flag } from "@/components/brand";
import { formatDateTime, formatMoney } from "@/lib/core";
import { asc } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Withdrawals" };

export default async function WithdrawalsPage() {
  const user = await requireUser("/dashboard/withdrawals");
  const [balance, list, beneficiaries, countryRows, feeFlat, feePercent] = await Promise.all([
    getWalletBalance(user.id, user.preferredCurrency),
    db.select().from(withdrawals).where(eq(withdrawals.userId, user.id)).orderBy(desc(withdrawals.createdAt)).limit(20),
    db.select({
      b: withdrawalBeneficiaries, iso2: countries.iso2, countryName: countries.name,
    }).from(withdrawalBeneficiaries)
      .innerJoin(countries, eq(countries.id, withdrawalBeneficiaries.countryId))
      .where(eq(withdrawalBeneficiaries.userId, user.id)),
    db.select().from(countries).where(eq(countries.active, true)).orderBy(asc(countries.sortOrder)),
    getSetting("withdrawal_fee_flat", "100"),
    getSetting("withdrawal_fee_percent", "0"),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Withdrawals" description="Move money from your wallet to your bank account securely." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="font-display text-lg font-semibold text-ink">Request withdrawal</h2>
          <p className="mb-5 mt-1 text-sm text-ink-muted">Funds are reserved instantly and released after review.</p>
          <WithdrawalRequestForm
            beneficiaries={beneficiaries.map((b) => ({
              id: b.b.id, bankName: b.b.bankName, accountNumber: b.b.accountNumber, accountName: b.b.accountName,
            }))}
            balance={balance}
            currency={user.preferredCurrency}
            feeFlat={feeFlat}
            feePercent={feePercent}
          />
        </Card>
        <Card>
          <h2 className="font-display text-lg font-semibold text-ink">Saved bank accounts</h2>
          <p className="mb-5 mt-1 text-sm text-ink-muted">Withdrawal destinations for your wallet.</p>
          <div className="space-y-2.5">
            {beneficiaries.length === 0 && (
              <p className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-ink-muted">No saved accounts yet.</p>
            )}
            {beneficiaries.map(({ b, iso2, countryName }) => (
              <div key={b.id} className="flex items-center gap-3 rounded-xl border border-line p-3.5">
                <Flag iso2={iso2} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{b.bankName} · {countryName}</p>
                  <p className="truncate font-mono text-xs text-ink-muted">{b.accountNumber} · {b.accountName}</p>
                </div>
                <RemoveBeneficiaryButton id={b.id} />
              </div>
            ))}
          </div>
          <div className="mt-6 border-t border-line pt-6">
            <h3 className="mb-4 text-sm font-semibold text-ink">Add new account</h3>
            <AddBeneficiaryForm countries={countryRows.map((c) => ({ id: c.id, name: c.name, iso2: c.iso2 }))} />
          </div>
        </Card>
      </div>
      <Card>
        <h2 className="font-display text-lg font-semibold text-ink">Withdrawal history</h2>
        {list.length === 0 ? (
          <div className="mt-5"><EmptyState title="No withdrawals yet" description="Your withdrawal requests will appear here." /></div>
        ) : (
          <div className="mt-4 divide-y divide-line/70">
            {list.map((w) => (
              <div key={w.id} className="flex items-center justify-between py-3.5">
                <div>
                  <p className="text-sm font-semibold text-ink">{formatMoney(w.netAmount, w.currencyCode)} <span className="text-xs font-normal text-ink-muted">(fee {w.feeAmount})</span></p>
                  <p className="text-xs text-ink-muted">{w.reference} · {formatDateTime(w.createdAt)}</p>
                </div>
                <StatusBadge status={w.status} />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
