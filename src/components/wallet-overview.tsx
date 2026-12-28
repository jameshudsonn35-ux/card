"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft, ArrowUpRight, Check, Clock3, Copy, Landmark, ReceiptText, Wallet, X,
} from "lucide-react";
import { toast } from "sonner";
import { confirmPaystackDepositReturnAction } from "@/actions/wallet";
import type { ActivityItem } from "@/lib/data";
import { formatDateTime, formatMoney } from "@/lib/core";
import { DepositForm } from "@/components/wallet-forms";
import { WalletCard } from "@/components/wallet-card";
import { Card, EmptyState, StatusBadge } from "@/components/ui";
import type { PaymentMethodOption } from "@/lib/payment-provider-types";

function PaystackReturnNotice({ reference }: { reference: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<
    "checking" | "confirmed" | "pending" | "failed" | "unavailable" | "error"
  >("checking");
  const [checking, setChecking] = useState(false);

  const applyResult = useCallback((result: Awaited<ReturnType<typeof confirmPaystackDepositReturnAction>>) => {
    setStatus(result.status);
    if (result.status === "confirmed") {
      toast.success("Paystack payment confirmed. Your wallet has been credited.");
      router.refresh();
    } else if (result.status === "failed") {
      toast.error("Paystack could not confirm this payment.");
    } else if (result.status === "unavailable") {
      toast.error("We could not find this wallet deposit.");
    }
  }, [router]);

  const applyError = useCallback((error: unknown) => {
    console.error("Could not confirm Paystack deposit from return page.", error);
    setStatus("error");
    toast.error("Could not confirm your payment yet. Please try again shortly.");
  }, []);

  const checkPayment = useCallback(async () => {
    setChecking(true);
    setStatus("checking");
    try {
      applyResult(await confirmPaystackDepositReturnAction(reference));
    } catch (error) {
      applyError(error);
    } finally {
      setChecking(false);
    }
  }, [applyError, applyResult, reference]);

  useEffect(() => {
    let active = true;
    void confirmPaystackDepositReturnAction(reference)
      .then((result) => {
        if (active) applyResult(result);
      })
      .catch((error: unknown) => {
        if (active) applyError(error);
      });
    return () => {
      active = false;
    };
  }, [applyError, applyResult, reference]);

  const message = status === "checking"
    ? "Checking your Paystack payment…"
    : status === "confirmed"
      ? "Payment confirmed. Your wallet has been credited."
      : status === "pending"
        ? "Payment is awaiting Paystack confirmation. Check again shortly; your wallet is credited only after verification."
        : status === "failed"
          ? "Paystack did not confirm this payment. Contact support if you were charged."
          : status === "unavailable"
            ? "We could not match this return to a wallet deposit."
            : "We could not check the payment status right now.";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`mb-5 rounded-2xl border p-4 text-sm ${
        status === "confirmed"
          ? "border-success/30 bg-success-soft text-success"
          : status === "failed" || status === "unavailable" || status === "error"
            ? "border-danger/30 bg-danger-soft text-danger"
            : "border-line bg-cream-light text-ink"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>{message}</span>
        {(status === "pending" || status === "error") && (
          <button
            type="button"
            disabled={checking}
            onClick={() => void checkPayment()}
            className="shrink-0 font-semibold underline underline-offset-2 disabled:opacity-60"
          >
            {checking ? "Checking…" : "Check payment status"}
          </button>
        )}
      </div>
    </div>
  );
}

function Dialog({
  title, onClose, children,
}: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/60 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-3xl shadow-pop sm:max-h-[calc(100dvh-3rem)]"
      >
        {children}
      </section>
    </div>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      className="absolute right-4 top-4 z-10 grid size-9 place-items-center rounded-xl border border-cream/20 bg-ink/25 text-cream backdrop-blur transition-colors hover:bg-cream/15 sm:right-5 sm:top-5"
      aria-label="Close dialog"
    >
      <X className="size-4" />
    </button>
  );
}

function ActivityIcon({ kind }: { kind: ActivityItem["kind"] }) {
  const icon = {
    sell: { Icon: ArrowUpRight, style: "bg-success-soft text-success" },
    buy: { Icon: ArrowDownLeft, style: "bg-info-soft text-info" },
    deposit: { Icon: Wallet, style: "bg-primary/10 text-primary" },
    withdrawal: { Icon: Landmark, style: "bg-warning-soft text-warning" },
  }[kind];
  return <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${icon.style}`}><icon.Icon className="size-5" /></span>;
}

function amountPrefix(kind: ActivityItem["kind"]) {
  return kind === "buy" || kind === "withdrawal" ? "−" : "+";
}

function ActivityDetails({ item, onClose }: { item: ActivityItem; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(item.reference);
      setCopied(true);
      toast.success("Reference copied.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy the reference.");
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-card">
      <div className="relative overflow-hidden bg-ink px-6 py-7 text-center text-cream">
        <div className="pointer-events-none absolute -right-10 -top-14 size-36 rounded-full bg-primary/30 blur-3xl" />
        <CloseButton onClose={onClose} />
        <div className="relative mx-auto grid size-12 place-items-center rounded-2xl border border-cream/15 bg-cream/10">
          <ActivityIcon kind={item.kind} />
        </div>
        <p className="relative mt-4 text-xs font-bold uppercase tracking-[0.18em] text-cream/55">Transaction record</p>
        <h3 className="relative mt-1 font-display text-xl font-semibold">{item.title}</h3>
        <p className="relative mt-4 font-display text-3xl font-semibold tabular tracking-tight">
          {amountPrefix(item.kind)}{formatMoney(item.amount, item.currency)}
        </p>
      </div>
      <div className="p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between rounded-2xl bg-cream p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-white text-ink-muted shadow-sm"><Clock3 className="size-4" /></span>
            <div>
              <p className="text-xs text-ink-muted">Status</p>
              <StatusBadge status={item.status} className="mt-1" />
            </div>
          </div>
          <span className="text-right text-xs text-ink-muted">{formatDateTime(item.date)}</span>
        </div>
        <dl className="divide-y divide-line/70">
          <div className="flex items-center justify-between gap-3 py-3">
            <dt className="text-sm text-ink-muted">Transaction type</dt>
            <dd className="text-sm font-semibold capitalize text-ink">{item.kind}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 py-3">
            <dt className="text-sm text-ink-muted">Reference</dt>
            <dd className="flex min-w-0 items-center gap-2 font-mono text-xs font-semibold text-ink">
              <span className="truncate">{item.reference}</span>
              <button type="button" onClick={copyReference} className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-cream hover:text-ink" aria-label="Copy transaction reference">
                {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
              </button>
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3 py-3">
            <dt className="text-sm text-ink-muted">Amount</dt>
            <dd className="text-sm font-bold tabular text-ink">{amountPrefix(item.kind)}{formatMoney(item.amount, item.currency)}</dd>
          </div>
        </dl>
        <p className="mt-4 flex items-start gap-2 rounded-xl border border-line/70 bg-cream-light p-3 text-xs leading-relaxed text-ink-muted">
          <ReceiptText className="mt-0.5 size-4 shrink-0 text-primary" />
          Keep this reference for your records or when contacting support about this transaction.
        </p>
      </div>
    </div>
  );
}

export function WalletOverview({
  balance, pending, totalEarnings, currency, activity, paymentMethods, depositReturnReference,
}: {
  balance: string;
  pending: string;
  totalEarnings: string;
  currency: string;
  activity: ActivityItem[];
  paymentMethods: PaymentMethodOption[];
  depositReturnReference?: string;
}) {
  const [depositOpen, setDepositOpen] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<ActivityItem | null>(null);

  return (
    <>
      {depositReturnReference && <PaystackReturnNotice reference={depositReturnReference} />}
      <div className="grid items-start gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <WalletCard
          balance={balance}
          pending={pending}
          totalEarnings={totalEarnings}
          currency={currency}
          variant="wallet"
          onFund={() => setDepositOpen(true)}
        />
        <Card className="flex h-[327px] min-h-0 min-w-0 flex-col p-4 sm:p-5">
          <div className="mb-3 flex shrink-0 items-center justify-between gap-3 px-1">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">Recent activity</h2>
              <p className="mt-0.5 text-xs text-ink-muted">Your latest wallet and trade transactions</p>
            </div>
            <Link href="/dashboard/transactions" className="shrink-0 text-xs font-semibold text-primary transition-colors hover:text-ink">View all</Link>
          </div>
          {activity.length ? (
            <div className="min-h-0 flex-1 divide-y divide-line/70 overflow-y-auto overscroll-contain pr-1">
              {activity.map((item) => (
                <button
                  key={`${item.kind}-${item.reference}`}
                  type="button"
                  onClick={() => setSelectedActivity(item)}
                  aria-haspopup="dialog"
                  className="group flex w-full items-center gap-3 rounded-xl px-1 py-3.5 text-left transition-colors hover:bg-cream/80 sm:px-2"
                >
                  <ActivityIcon kind={item.kind} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{item.title}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <StatusBadge status={item.status} />
                      <span className="text-[0.68rem] text-ink-muted">{formatDateTime(item.date)}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block whitespace-nowrap text-sm font-bold tabular text-ink">
                      {amountPrefix(item.kind)}{formatMoney(item.amount, item.currency)}
                    </span>
                    <span className="mt-1 block text-[0.65rem] font-medium uppercase tracking-wide text-ink-muted">{item.kind}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <EmptyState title="No activity yet" description="Deposits, trades, and withdrawals will appear here." />
            </div>
          )}
        </Card>
      </div>

      {depositOpen && (
        <Dialog title="Add funds to your wallet" onClose={() => setDepositOpen(false)}>
          <div className="overflow-hidden rounded-2xl bg-white shadow-card">
            <div className="relative overflow-hidden bg-ink px-6 py-7 text-center text-cream">
              <div className="pointer-events-none absolute -right-10 -top-14 size-36 rounded-full bg-primary/30 blur-3xl" />
              <CloseButton onClose={() => setDepositOpen(false)} />
              <span className="relative mx-auto grid size-12 place-items-center rounded-2xl border border-cream/15 bg-cream/10">
                <Wallet className="size-5 text-primary" />
              </span>
              <p className="relative mt-4 text-xs font-bold uppercase tracking-[0.18em] text-cream/55">Wallet funding</p>
              <h3 className="relative mt-1 font-display text-xl font-semibold">Add funds</h3>
            </div>
            <div className="p-5 sm:p-6">
              <DepositForm
                currency={currency}
                paymentMethods={paymentMethods}
              />
            </div>
          </div>
        </Dialog>
      )}

      {selectedActivity && (
        <Dialog title="Transaction details" onClose={() => setSelectedActivity(null)}>
          <ActivityDetails item={selectedActivity} onClose={() => setSelectedActivity(null)} />
        </Dialog>
      )}
    </>
  );
}
