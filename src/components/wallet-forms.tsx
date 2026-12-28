"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import Decimal from "decimal.js-light";
import { Check, Landmark, Loader2, LockKeyhole, Plus, Trash2 } from "lucide-react";
import { initDepositAction, addBeneficiaryAction, removeBeneficiaryAction, requestWithdrawalAction } from "@/actions/wallet";
import { Field } from "@/components/forms";
import { Flag } from "@/components/brand";
import {
  convertDepositLimitsToPaymentCurrency,
  formatDepositPaymentAmount,
  isDepositAmountWithinLimits,
  parseDepositAmount,
  parseDepositLimits,
} from "@/lib/deposit-validation";
import type { PaymentMethodOption } from "@/lib/payment-provider-types";

export function DepositForm({
  currency, paymentMethods,
}: {
  currency: string;
  paymentMethods: PaymentMethodOption[];
}) {
  const [pending, start] = useTransition();
  const [amount, setAmount] = useState("");
  const [selectedProvider, setSelectedProvider] = useState(paymentMethods[0]?.provider ?? "");
  const [selectedCurrency, setSelectedCurrency] = useState(paymentMethods[0]?.currencies[0]?.code ?? "");
  const method = paymentMethods.find((item) => item.provider === selectedProvider) ?? paymentMethods[0];
  const paymentCurrency = method?.currencies.find((item) => item.code === selectedCurrency) ?? method?.currencies[0];
  const walletLimits = method ? parseDepositLimits(method.minAmount, method.maxAmount) : null;
  const paymentLimits = walletLimits && paymentCurrency
    ? convertDepositLimitsToPaymentCurrency(
      walletLimits,
      new Decimal(paymentCurrency.rate),
      paymentCurrency.decimals,
    )
    : null;
  const paymentAmount = paymentCurrency ? parseDepositAmount(amount, paymentCurrency.decimals) : null;
  const paymentQuote = paymentAmount && paymentCurrency
    ? formatDepositPaymentAmount(paymentAmount, paymentCurrency.decimals)
    : null;
  const estimatedWalletAmount = paymentAmount && paymentCurrency && method
    ? paymentAmount.div(new Decimal(paymentCurrency.rate))
      .toDecimalPlaces(method.walletDecimals, Decimal.ROUND_HALF_UP)
    : null;
  const validAmount = Boolean(
    walletLimits
    && paymentLimits
    && paymentCurrency
    && isDepositAmountWithinLimits(amount, paymentLimits, paymentCurrency.decimals)
    && paymentQuote
    && estimatedWalletAmount?.gt(0)
    && estimatedWalletAmount.gte(walletLimits.min)
    && estimatedWalletAmount.lte(walletLimits.max),
  );
  const amountHint = paymentLimits && paymentCurrency
    ? `Allowed: ${paymentCurrency.code} ${paymentLimits.minText}–${paymentCurrency.code} ${paymentLimits.maxText}.`
    : undefined;

  return (
    <div className="space-y-4">
      {paymentMethods.length ? (
        <>
          <Field label="Payment method" required>
            <div role="radiogroup" className="max-h-56 space-y-2 overflow-y-auto overscroll-contain pr-1">
              {paymentMethods.map((item) => (
                <button
                  key={item.provider}
                  type="button"
                  role="radio"
                  aria-checked={method?.provider === item.provider}
                  onClick={() => {
                    setSelectedProvider(item.provider);
                    setSelectedCurrency(item.currencies[0]?.code ?? "");
                    setAmount("");
                  }}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${
                    method?.provider === item.provider
                      ? "border-primary bg-primary/[0.05] shadow-sm"
                      : "border-line bg-cream-light hover:border-primary/40"
                  }`}
                >
                  <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-white">
                    <Image src={item.logo} alt={`${item.name} logo`} width={40} height={40} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">{item.name}</span>
                    <span className="mt-0.5 block text-xs text-ink-muted">
                      {item.currencies.map((currencyOption) => currencyOption.code).join(" · ")}
                    </span>
                  </span>
                  {method?.provider === item.provider && <Check className="size-4 shrink-0 text-primary" />}
                </button>
              ))}
            </div>
          </Field>
          {method && method.currencies.length > 0 && (
            <Field label="You pay in" required hint="Choose the currency the payment provider will charge.">
              <div role="radiogroup" aria-label="Payment currency" className="flex max-w-full gap-2 overflow-x-auto overscroll-x-contain pb-2">
                {method.currencies.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    role="radio"
                    aria-checked={paymentCurrency?.code === item.code}
                    onClick={() => {
                      setSelectedCurrency(item.code);
                      setAmount("");
                    }}
                    className={`flex w-40 shrink-0 items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                      paymentCurrency?.code === item.code
                        ? "border-primary bg-primary/[0.05] shadow-sm"
                        : "border-line bg-cream-light hover:border-primary/40"
                    }`}
                  >
                    {item.countryIso2
                      ? <Flag iso2={item.countryIso2} size="md" />
                      : <span className="grid size-7 shrink-0 place-items-center rounded-md bg-cream-deep text-[9px] font-bold text-ink-muted">{item.code}</span>}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{item.name}</span>
                      <span className="block text-xs text-ink-muted">{item.code}</span>
                    </span>
                    {paymentCurrency?.code === item.code && <Check className="size-4 shrink-0 text-primary" />}
                  </button>
                ))}
              </div>
            </Field>
          )}
          <Field
            label={`Payment amount (${paymentCurrency?.code ?? ""})`}
            required
            hint={amountHint}
          >
            <input
              type="number"
              min={paymentLimits?.minText}
              max={paymentLimits?.maxText}
              step={paymentCurrency ? (1 / 10 ** paymentCurrency.decimals).toString() : "0.01"}
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input-field py-3.5 text-lg font-bold tabular"
              placeholder={paymentCurrency ? `Enter amount in ${paymentCurrency.code}` : "Enter amount"}
              aria-invalid={amount.length > 0 && !validAmount}
            />
          </Field>
          {paymentCurrency && paymentQuote && estimatedWalletAmount && validAmount && (
            <div className="rounded-2xl border border-line bg-cream-light p-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink-muted">Estimated wallet credit</span>
                <span className="font-bold tabular text-ink">{currency} {estimatedWalletAmount.toFixed(method?.walletDecimals ?? 2)}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                You will pay {paymentCurrency.code} {paymentQuote.amount}. The wallet credit is estimated using the current exchange rate.
              </p>
              {paymentCurrency.code !== currency && (
                <p className="mt-2 border-t border-line/70 pt-2 text-xs leading-relaxed text-ink-muted">
                  Rate: 1 {currency} ≈ {new Decimal(paymentCurrency.rate).toFixed(12)} {paymentCurrency.code}. Your wallet credit may change slightly before checkout.{" "}
                  <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer" className="text-[10px] text-ink-muted underline decoration-dotted underline-offset-2 hover:text-primary">Rates By Exchange Rate API</a>.
                </p>
              )}
            </div>
          )}
          <div className="flex justify-center pt-1">
            <button
              type="button"
              disabled={pending || !validAmount || !method || !paymentCurrency || !paymentQuote}
              className="btn btn-primary w-full max-w-xs justify-center py-3"
              onClick={() => {
                if (!method || !paymentCurrency) return;
                start(async () => {
                  const res = await initDepositAction({
                    provider: method.provider,
                    amount,
                    paymentCurrency: paymentCurrency.code,
                  });
                  if (res.ok && res.url) window.location.assign(res.url);
                  else toast.error(res.error ?? "Could not start secure payment.");
                });
              }}
            >
              {pending ? <Loader2 className="size-4 animate-spin" /> : <LockKeyhole className="size-4" />}
              {pending ? "Opening secure checkout…" : "Continue to payment"}
            </button>
          </div>
          <p className="text-center text-xs text-ink-muted">Your wallet is credited after payment confirmation.</p>
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-line bg-cream-light px-4 py-6 text-center">
          <LockKeyhole className="mx-auto size-5 text-ink-muted" />
          <p className="mt-2 text-sm font-semibold text-ink">Online payments unavailable</p>
          <p className="mt-1 text-xs text-ink-muted">No active payment methods are available for your wallet currency right now.</p>
        </div>
      )}
    </div>
  );
}

export function AddBeneficiaryForm({ countries }: { countries: { id: number; name: string; iso2: string }[] }) {
  const [pending, start] = useTransition();
  const [countryId, setCountryId] = useState(String(countries[0]?.id ?? ""));
  const country = countries.find((c) => String(c.id) === countryId);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const res = await addBeneficiaryAction(fd);
          if (res.ok) {
            toast.success("Bank account saved.");
            (e.target as HTMLFormElement).reset();
          } else toast.error(res.error ?? "Could not save account.");
        });
      }}
    >
      <Field label="Country" required>
        <div className="relative">
          {country && <span className="absolute left-3 top-1/2 -translate-y-1/2"><Flag iso2={country.iso2} size="sm" /></span>}
          <select name="countryId" value={countryId} onChange={(e) => setCountryId(e.target.value)} className="input-field pl-11">
            {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </Field>
      <Field label="Bank name" required>
        <input name="bankName" className="input-field" placeholder="e.g. GTBank, Equity, Absa" required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Account number" required>
          <input name="accountNumber" className="input-field font-mono" placeholder="0123456789" required />
        </Field>
        <Field label="Account name" required>
          <input name="accountName" className="input-field" placeholder="As shown on your account" required />
        </Field>
      </div>
      <button disabled={pending} className="btn btn-primary w-full py-3">
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Save bank account
      </button>
    </form>
  );
}

export function WithdrawalRequestForm({
  beneficiaries, balance, currency, feeFlat, feePercent,
}: {
  beneficiaries: { id: string; bankName: string; accountNumber: string; accountName: string }[];
  balance: string;
  currency: string;
  feeFlat: string;
  feePercent: string;
}) {
  const [pending, start] = useTransition();
  const [beneficiaryId, setBeneficiaryId] = useState(beneficiaries[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const fee = amount ? (Number(amount) * Number(feePercent)) / 100 + Number(feeFlat) : 0;
  const total = Number(amount || 0) + fee;
  const valid = Number(amount) > 0 && beneficiaryId && total <= Number(balance);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        const fd = new FormData();
        fd.set("beneficiaryId", beneficiaryId);
        fd.set("amount", amount);
        start(async () => {
          const res = await requestWithdrawalAction(fd);
          if (res.ok) {
            toast.success("Withdrawal submitted. Funds are reserved until processing completes.");
            setAmount("");
          } else toast.error(res.error ?? "Withdrawal failed.");
        });
      }}
    >
      <Field label="Destination account" required>
        {beneficiaries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-3 text-sm text-ink-muted">Save a bank account first.</p>
        ) : (
          <div className="space-y-2">
            {beneficiaries.map((b) => (
              <label key={b.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-all ${beneficiaryId === b.id ? "border-ink bg-cream shadow-card" : "border-line"}`}>
                <input type="radio" name="beneficiaryPick" checked={beneficiaryId === b.id} onChange={() => setBeneficiaryId(b.id)} className="accent-[#191916]" />
                <Landmark className="size-4 text-ink-muted" />
                <span className="text-sm font-semibold text-ink">{b.bankName}</span>
                <span className="ml-auto font-mono text-xs text-ink-muted">{b.accountNumber} · {b.accountName}</span>
              </label>
            ))}
          </div>
        )}
      </Field>
      <Field label={`Amount (${currency})`} required hint={`Available: ${currency} ${Number(balance).toLocaleString()}`}>
        <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className="input-field py-3.5 text-lg font-bold tabular" placeholder="20000" />
      </Field>
      {amount && (
        <dl className="space-y-1.5 rounded-2xl bg-cream p-4 text-sm">
          <div className="flex justify-between"><dt className="text-ink-muted">Withdrawal amount</dt><dd className="tabular font-medium">{currency} {Number(amount).toLocaleString()}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-muted">Fee</dt><dd className="tabular font-medium">{currency} {fee.toFixed(2)}</dd></div>
          <div className="flex justify-between border-t border-line pt-1.5"><dt className="font-semibold text-ink">Total debited</dt><dd className="tabular font-bold text-ink">{currency} {total.toLocaleString()}</dd></div>
        </dl>
      )}
      <button disabled={pending || !valid} className="btn btn-primary w-full py-3.5">
        {pending && <Loader2 className="size-4 animate-spin" />} Request withdrawal
      </button>
    </form>
  );
}

export function RemoveBeneficiaryButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => {
        if (!confirm("Remove this bank account?")) return;
        start(async () => {
          const res = await removeBeneficiaryAction(id);
          if (res.ok) toast.success("Removed.");
          else toast.error(res.error ?? "Could not remove.");
        });
      }}
      className="grid size-8 place-items-center rounded-lg text-danger transition-colors hover:bg-danger-soft"
      aria-label="Remove account"
    >
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
    </button>
  );
}
