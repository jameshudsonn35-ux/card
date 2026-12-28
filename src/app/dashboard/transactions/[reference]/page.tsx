import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eq, asc } from "drizzle-orm";
import { ArrowLeft, LifeBuoy, CheckCircle2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/db";
import {
  sellOrders, sellOrderStatusHistories, giftCardBrands, countries,
  buyOrders, buyOrderItems, deposits, withdrawals, withdrawalBeneficiaries,
} from "@/db/schema";
import { Card, StatusBadge } from "@/components/ui";
import { BrandMark, Flag } from "@/components/brand";
import { RevealCodesButton } from "@/components/reveal-codes";
import { formatDateTime, formatMoney, maskCode, decrypt } from "@/lib/core";

export const dynamic = "force-dynamic";

function Row({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className={`text-right text-sm font-semibold text-ink ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}

export default async function TransactionDetailPage({ params }: { params: Promise<{ reference: string }> }) {
  const user = await requireUser();
  const { reference } = await params;

  // --- Sell order ---
  const [sell] = await db.select({
    order: sellOrders, brandName: giftCardBrands.name, brandColor: giftCardBrands.color,
    brandText: giftCardBrands.textColor, brandImageUrl: giftCardBrands.imageUrl,
    countryName: countries.name, iso2: countries.iso2,
  }).from(sellOrders)
    .innerJoin(giftCardBrands, eq(giftCardBrands.id, sellOrders.brandId))
    .innerJoin(countries, eq(countries.id, sellOrders.countryId))
    .where(eq(sellOrders.reference, reference)).limit(1);

  if (sell) {
    if (sell.order.userId !== user.id) redirect("/dashboard/transactions");
    const history = await db.select().from(sellOrderStatusHistories)
      .where(eq(sellOrderStatusHistories.orderId, sell.order.id))
      .orderBy(asc(sellOrderStatusHistories.createdAt));
    const masked = sell.order.cardCodeEncrypted
      ? maskCode(decrypt(sell.order.cardCodeEncrypted))
      : null;
    return (
      <div className="space-y-6">
        <Link href="/dashboard/transactions" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-ink">
          <ArrowLeft className="size-4" /> All transactions
        </Link>
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Card>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <BrandMark name={sell.brandName} color={sell.brandColor} textColor={sell.brandText} imageUrl={sell.brandImageUrl} size="lg" />
                <div>
                  <h1 className="font-display text-2xl font-semibold text-ink">Sold {sell.brandName}</h1>
                  <p className="mt-0.5 flex items-center gap-2 text-sm text-ink-muted">
                    <Flag iso2={sell.iso2} size="sm" /> {sell.countryName} · {sell.order.format === "ecode" ? "E-code" : "Physical"}
                  </p>
                </div>
              </div>
              <StatusBadge status={sell.order.status} />
            </div>
            <dl className="mt-6 divide-y divide-line/70">
              <Row label="Reference" value={sell.order.reference} mono />
              <Row label="Card balance" value={`${sell.order.currencyCode} ${Number(sell.order.amount).toLocaleString()}`} />
              <Row label="Rate applied" value={`× ${sell.order.rateApplied}`} />
              <Row label="Fee" value={`${sell.order.currencyCode} ${sell.order.feeAmount}`} />
              <Row label="Exchange rate" value={`1 ${sell.order.currencyCode} ≈ ${Number(sell.order.fxRate).toFixed(4)} ${sell.order.payoutCurrency}`} />
              <Row label="Payout to wallet" value={<span className="text-success">{formatMoney(sell.order.payoutAmount, sell.order.payoutCurrency)}</span>} />
              {masked && <Row label="Card code" value={masked} mono />}
              {sell.order.serialNumber && <Row label="Serial" value={sell.order.serialNumber} mono />}
              <Row label="Submitted" value={formatDateTime(sell.order.createdAt)} />
            </dl>
            {sell.order.status === "rejected" && sell.order.rejectionReason && (
              <div className="mt-4 rounded-2xl bg-danger-soft p-4 text-sm font-medium text-danger">
                Rejected: {sell.order.rejectionReason}
              </div>
            )}
            <div className="mt-6">
              <Link href={`/dashboard/support/new?ref=${sell.order.reference}`} className="btn btn-outline">
                <LifeBuoy className="size-4" /> Get help with this trade
              </Link>
            </div>
          </Card>
          <Card>
            <h2 className="font-display text-lg font-semibold text-ink">Verification timeline</h2>
            <ol className="mt-5 space-y-5">
              {history.map((h) => (
                <li key={h.id} className="flex gap-3.5">
                  <div className="flex flex-col items-center">
                    <span className="grid size-7 place-items-center rounded-full bg-success-soft text-success">
                      <CheckCircle2 className="size-4" />
                    </span>
                    <span className="mt-1 w-px flex-1 bg-line" />
                  </div>
                  <div className="pb-1">
                    <p className="text-sm font-semibold capitalize text-ink">{h.toStatus.replace(/_/g, " ")}</p>
                    {h.note && <p className="text-xs text-ink-muted">{h.note}</p>}
                    <p className="mt-0.5 text-[0.68rem] text-ink-muted">{formatDateTime(h.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    );
  }

  // --- Buy order ---
  const [buy] = await db.select({
    order: buyOrders, brandName: giftCardBrands.name, brandColor: giftCardBrands.color,
    brandText: giftCardBrands.textColor, brandImageUrl: giftCardBrands.imageUrl,
    countryName: countries.name, iso2: countries.iso2,
  }).from(buyOrders)
    .innerJoin(giftCardBrands, eq(giftCardBrands.id, buyOrders.brandId))
    .innerJoin(countries, eq(countries.id, buyOrders.countryId))
    .where(eq(buyOrders.reference, reference)).limit(1);

  if (buy) {
    if (buy.order.userId !== user.id) redirect("/dashboard/transactions");
    const items = await db.select().from(buyOrderItems).where(eq(buyOrderItems.orderId, buy.order.id));
    return (
      <div className="space-y-6">
        <Link href="/dashboard/transactions" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-ink">
          <ArrowLeft className="size-4" /> All transactions
        </Link>
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Card>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <BrandMark name={buy.brandName} color={buy.brandColor} textColor={buy.brandText} imageUrl={buy.brandImageUrl} size="lg" />
                <div>
                  <h1 className="font-display text-2xl font-semibold text-ink">Bought {buy.brandName}</h1>
                  <p className="mt-0.5 flex items-center gap-2 text-sm text-ink-muted">
                    <Flag iso2={buy.iso2} size="sm" /> {buy.countryName} · {buy.order.deliveryType} delivery
                  </p>
                </div>
              </div>
              <StatusBadge status={buy.order.status} />
            </div>
            <dl className="mt-6 divide-y divide-line/70">
              <Row label="Reference" value={buy.order.reference} mono />
              <Row label="Denomination" value={`${buy.order.currencyCode} ${Number(buy.order.denomination).toLocaleString()} × ${buy.order.quantity}`} />
              <Row label="Unit price" value={`${buy.order.currencyCode} ${buy.order.unitPrice}`} />
              <Row label="Fee" value={`${buy.order.currencyCode} ${buy.order.feeAmount}`} />
              <Row label="Total paid" value={formatMoney(buy.order.totalAmount, buy.order.currencyCode)} />
              <Row label="Payment method" value="Wallet balance" />
              <Row label="Purchased" value={formatDateTime(buy.order.createdAt)} />
              {buy.order.deliveredAt && <Row label="Delivered" value={formatDateTime(buy.order.deliveredAt)} />}
            </dl>
          </Card>
          <Card>
            <h2 className="font-display text-lg font-semibold text-ink">Secure delivery</h2>
            <p className="mt-1 text-sm text-ink-muted">{items.length} code{items.length === 1 ? "" : "s"} in this order.</p>
            <div className="mt-5">
              {buy.order.status === "fulfilled" ? (
                <RevealCodesButton reference={buy.order.reference} />
              ) : (
                <p className="rounded-2xl bg-cream p-4 text-sm text-ink-muted">
                  Codes appear here once the order is fulfilled.
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // --- Deposit ---
  const [dep] = await db.select().from(deposits).where(eq(deposits.reference, reference)).limit(1);
  if (dep && dep.userId === user.id) {
    return (
      <div className="space-y-6">
        <Link href="/dashboard/transactions" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-ink">
          <ArrowLeft className="size-4" /> All transactions
        </Link>
        <Card className="mx-auto max-w-2xl">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-2xl font-semibold text-ink">Wallet deposit</h1>
            <StatusBadge status={dep.status} />
          </div>
          <dl className="mt-6 divide-y divide-line/70">
            <Row label="Reference" value={dep.reference} mono />
            <Row label="Amount" value={formatMoney(dep.amount, dep.currencyCode)} />
            <Row label="Method" value={dep.provider === "manual" ? "Bank transfer (manual confirmation)" : "Paystack"} />
            <Row label="Created" value={formatDateTime(dep.createdAt)} />
          </dl>
        </Card>
      </div>
    );
  }

  // --- Withdrawal ---
  const [wd] = await db.select({
    w: withdrawals, bank: withdrawalBeneficiaries.bankName,
    acc: withdrawalBeneficiaries.accountNumber, name: withdrawalBeneficiaries.accountName,
  }).from(withdrawals)
    .leftJoin(withdrawalBeneficiaries, eq(withdrawalBeneficiaries.id, withdrawals.beneficiaryId))
    .where(eq(withdrawals.reference, reference)).limit(1);
  if (wd && wd.w.userId === user.id) {
    return (
      <div className="space-y-6">
        <Link href="/dashboard/transactions" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-ink">
          <ArrowLeft className="size-4" /> All transactions
        </Link>
        <Card className="mx-auto max-w-2xl">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-2xl font-semibold text-ink">Withdrawal</h1>
            <StatusBadge status={wd.w.status} />
          </div>
          <dl className="mt-6 divide-y divide-line/70">
            <Row label="Reference" value={wd.w.reference} mono />
            <Row label="Amount" value={formatMoney(wd.w.netAmount, wd.w.currencyCode)} />
            <Row label="Fee" value={formatMoney(wd.w.feeAmount, wd.w.currencyCode)} />
            <Row label="Bank" value={wd.bank ?? "—"} />
            <Row label="Account" value={<span className="font-mono">{wd.name} · {wd.acc}</span>} />
            <Row label="Requested" value={formatDateTime(wd.w.createdAt)} />
            {wd.w.processedAt && <Row label="Processed" value={formatDateTime(wd.w.processedAt)} />}
          </dl>
          {wd.w.failureReason && (
            <div className="mt-4 rounded-2xl bg-danger-soft p-4 text-sm font-medium text-danger">{wd.w.failureReason}</div>
          )}
        </Card>
      </div>
    );
  }

  notFound();
}
