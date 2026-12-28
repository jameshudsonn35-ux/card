"use server";

import { and, eq, gte, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { countries, currencies, deposits, withdrawals, withdrawalBeneficiaries } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { makeReference, money, dec } from "@/lib/core";
import { holdForWithdrawal } from "@/lib/fin";
import { notifyEvent } from "@/lib/notify";
import { fxConvertRate, getSetting } from "@/lib/quotes";
import {
  convertDepositLimitsToPaymentCurrency,
  formatDepositPaymentAmount,
  isDepositAmountWithinLimits,
  parseDepositAmount,
} from "@/lib/deposit-validation";
import type { ActionResult } from "@/actions/auth";
import {
  getPaymentProviderConfig,
  hasPaymentProviderCredentials,
  hasPublicNowPaymentsWebhookUrl,
} from "@/lib/payment-provider-config";
import { initializeProviderPayment, verifyPaystackPayment } from "@/lib/payment-provider-api";
import { creditVerifiedDeposit, isDepositReference } from "@/lib/payment-webhooks";
import { isPaymentProvider } from "@/lib/payment-provider-types";
import Decimal from "decimal.js-light";

// ---------- Deposits ----------
export async function initDepositAction(input: {
  provider: unknown;
  amount: unknown;
  paymentCurrency: unknown;
}): Promise<{ ok: boolean; error?: string; url?: string }> {
  const user = await requireUser("/dashboard/wallet");
  if (!isPaymentProvider(input.provider)) {
    return { ok: false, error: "Select a valid payment method." };
  }
  const provider = input.provider;
  const config = await getPaymentProviderConfig(provider);
  if (!config.active) return { ok: false, error: "This payment method is not currently available." };
  if (!config.limits) {
    console.error(`${provider} deposit limits are invalid.`);
    return { ok: false, error: "Payment limits are unavailable. Please contact support." };
  }
  if (!hasPaymentProviderCredentials(provider)) {
    return { ok: false, error: "This payment method is not fully configured." };
  }
  if (provider === "nowpayments" && !hasPublicNowPaymentsWebhookUrl()) {
    return {
      ok: false,
      error: "NOWPayments needs a public HTTPS APP_URL to send payment confirmations. Use your deployed URL or an HTTPS tunnel; localhost cannot receive its webhooks.",
    };
  }

  const paymentCurrency = typeof input.paymentCurrency === "string"
    ? input.paymentCurrency.trim().toUpperCase()
    : "";
  if (!/^[A-Z]{3}$/.test(paymentCurrency) || !config.allowedCurrencies.includes(paymentCurrency)) {
    return { ok: false, error: "Select a currency accepted by this payment method." };
  }
  if (!user.email) return { ok: false, error: "Add an email address before starting payment." };
  const [walletCurrencyRow, paymentCurrencyRow] = await Promise.all([
    db.select({ decimals: currencies.decimals }).from(currencies)
      .where(and(eq(currencies.code, user.preferredCurrency), eq(currencies.active, true))).limit(1),
    db.select({ decimals: currencies.decimals }).from(currencies)
      .where(and(eq(currencies.code, paymentCurrency), eq(currencies.active, true))).limit(1),
  ]);
  const walletCurrency = walletCurrencyRow[0];
  const paymentCurrencyInfo = paymentCurrencyRow[0];
  if (
    !walletCurrency
    || !paymentCurrencyInfo
    || !Number.isInteger(walletCurrency.decimals)
    || walletCurrency.decimals < 0
    || walletCurrency.decimals > 2
    || !Number.isInteger(paymentCurrencyInfo.decimals)
    || paymentCurrencyInfo.decimals < 0
    || paymentCurrencyInfo.decimals > 6
  ) {
    return { ok: false, error: "Your wallet currency is not supported for online payments." };
  }
  const quotedRate = await fxConvertRate(user.preferredCurrency, paymentCurrency);
  if (!quotedRate?.gt(0)) {
    return { ok: false, error: "The exchange rate for this payment currency is unavailable. Please try again later." };
  }
  const rate = new Decimal(quotedRate.toFixed(12));
  const paymentLimits = convertDepositLimitsToPaymentCurrency(
    config.limits,
    rate,
    paymentCurrencyInfo.decimals,
  );
  if (!paymentLimits) {
    return { ok: false, error: "Payment limits are unavailable for this currency. Please contact support." };
  }

  const amountRaw = typeof input.amount === "string" ? input.amount : "";
  const paymentAmountDecimal = parseDepositAmount(amountRaw, paymentCurrencyInfo.decimals);
  if (!paymentAmountDecimal?.gt(0)) return { ok: false, error: "Enter a valid payment amount." };
  if (!isDepositAmountWithinLimits(amountRaw, paymentLimits, paymentCurrencyInfo.decimals)) {
    if (paymentAmountDecimal.lt(paymentLimits.min)) {
      return { ok: false, error: `Minimum payment amount is ${paymentCurrency} ${paymentLimits.minText}.` };
    }
    if (paymentAmountDecimal.gt(paymentLimits.max)) {
      return { ok: false, error: `Maximum payment amount is ${paymentCurrency} ${paymentLimits.maxText}.` };
    }
    return { ok: false, error: `Enter an amount between ${paymentCurrency} ${paymentLimits.minText} and ${paymentCurrency} ${paymentLimits.maxText}.` };
  }

  const paymentQuote = formatDepositPaymentAmount(paymentAmountDecimal, paymentCurrencyInfo.decimals);
  if (!paymentQuote) {
    return { ok: false, error: "The payment amount exceeds the supported limit for this currency." };
  }
  const walletAmountDecimal = paymentAmountDecimal.div(rate)
    .toDecimalPlaces(walletCurrency.decimals, Decimal.ROUND_HALF_UP);
  if (
    !walletAmountDecimal.gt(0)
    || walletAmountDecimal.lt(config.limits.min)
    || walletAmountDecimal.gt(config.limits.max)
  ) {
    return { ok: false, error: "This amount converts outside the allowed deposit range. Adjust the payment amount and try again." };
  }
  const amount = money(walletAmountDecimal);

  const reference = makeReference("DEP");
  const windowStart = new Date(Date.now() - 10 * 60 * 1000);
  const reservation = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`);
    const recentAttempts = await tx.select({ id: deposits.id }).from(deposits)
      .where(and(
        eq(deposits.userId, user.id),
        gte(deposits.createdAt, windowStart),
      ))
      .limit(3);
    if (recentAttempts.length >= 3) return null;

    const [deposit] = await tx.insert(deposits).values({
      reference,
      userId: user.id,
      amount,
      currencyCode: user.preferredCurrency,
      paymentAmount: paymentQuote.amount,
      paymentCurrency,
      fxRate: rate.toFixed(12),
      provider,
      status: "pending",
    }).returning({ id: deposits.id });
    return deposit;
  });
  if (!reservation) {
    return { ok: false, error: "Too many payment attempts. Please wait a few minutes and try again." };
  }

  let checkoutUrl: string;
  let providerReference: string;
  try {
    const initialized = await initializeProviderPayment({
      provider,
      reference,
      amount: paymentQuote.amount,
      paystackMinorAmount: paymentQuote.minorAmount,
      currency: paymentCurrency,
      email: user.email,
      customerName: user.fullName ?? "",
    });
    checkoutUrl = initialized.checkoutUrl;
    providerReference = initialized.providerReference;
  } catch (error) {
    console.error(`${provider} deposit initialization failed.`, error);
    await db.update(deposits).set({ status: "failed", updatedAt: new Date() })
      .where(eq(deposits.id, reservation.id));
    if (provider === "nowpayments" && process.env.NODE_ENV !== "production" && error instanceof Error) {
      return { ok: false, error: `NOWPayments initialization failed: ${error.message}` };
    }
    return { ok: false, error: "Could not start secure payment. Please try again later." };
  }

  await db.update(deposits).set({
    providerRef: providerReference,
    updatedAt: new Date(),
  }).where(eq(deposits.id, reservation.id));
  return { ok: true, url: checkoutUrl };
}

export async function confirmPaystackDepositReturnAction(
  value: unknown,
): Promise<{ status: "confirmed" | "pending" | "failed" | "unavailable" }> {
  const user = await requireUser("/dashboard/wallet");
  if (!isDepositReference(value)) return { status: "unavailable" };

  const depositFilter = and(
    eq(deposits.reference, value),
    eq(deposits.userId, user.id),
    eq(deposits.provider, "paystack"),
  );
  const [deposit] = await db.select({ status: deposits.status }).from(deposits)
    .where(depositFilter).limit(1);
  if (!deposit) return { status: "unavailable" };
  if (deposit.status === "successful") {
    revalidatePath("/dashboard/wallet");
    revalidatePath("/dashboard/transactions");
    return { status: "confirmed" };
  }
  if (deposit.status !== "pending") return { status: "failed" };

  let payment;
  try {
    payment = await verifyPaystackPayment(value);
  } catch (error) {
    console.error("Paystack return verification failed.", error);
    return { status: "pending" };
  }
  if (!payment?.successful) return { status: "pending" };

  const creditResult = await creditVerifiedDeposit("paystack", payment);
  if (creditResult === "not-found") return { status: "unavailable" };
  const [updatedDeposit] = await db.select({ status: deposits.status }).from(deposits)
    .where(depositFilter).limit(1);
  if (updatedDeposit?.status === "successful") {
    revalidatePath("/dashboard/wallet");
    revalidatePath("/dashboard/transactions");
    return { status: "confirmed" };
  }
  if (updatedDeposit?.status === "failed") return { status: "failed" };
  return { status: "pending" };
}

// ---------- Beneficiaries ----------
export async function addBeneficiaryAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/dashboard/withdrawals");
  const countryId = Number(formData.get("countryId") ?? 0);
  const bankName = String(formData.get("bankName") ?? "").trim();
  const accountNumber = String(formData.get("accountNumber") ?? "").trim();
  const accountName = String(formData.get("accountName") ?? "").trim();

  if (!countryId) return { ok: false, error: "Select a country." };
  if (bankName.length < 2) return { ok: false, error: "Enter the bank name." };
  if (!/^[0-9]{6,20}$/.test(accountNumber)) return { ok: false, error: "Enter a valid account number (6-20 digits)." };
  if (accountName.length < 3) return { ok: false, error: "Enter the account holder name." };

  const [country] = await db.select().from(countries).where(eq(countries.id, countryId)).limit(1);
  if (!country) return { ok: false, error: "Unsupported country." };

  try {
    await db.insert(withdrawalBeneficiaries).values({
      userId: user.id, countryId, bankName, accountNumber, accountName,
      currencyCode: country.defaultCurrency,
    });
  } catch {
    return { ok: false, error: "This bank account is already saved." };
  }
  revalidatePath("/dashboard/withdrawals");
  return { ok: true };
}

export async function removeBeneficiaryAction(id: string): Promise<ActionResult> {
  const user = await requireUser("/dashboard/withdrawals");
  await db.delete(withdrawalBeneficiaries).where(
    and(eq(withdrawalBeneficiaries.id, id), eq(withdrawalBeneficiaries.userId, user.id)),
  );
  revalidatePath("/dashboard/withdrawals");
  return { ok: true };
}

// ---------- Withdrawals ----------
export async function requestWithdrawalAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/dashboard/withdrawals");
  const beneficiaryId = String(formData.get("beneficiaryId") ?? "");
  const amountRaw = String(formData.get("amount") ?? "");
  const amount = money(amountRaw);

  const min = dec(await getSetting("min_withdrawal", "1000"));
  const feeFlat = dec(await getSetting("withdrawal_fee_flat", "100"));
  const feePercent = dec(await getSetting("withdrawal_fee_percent", "0"));

  if (dec(amount).lt(min)) return { ok: false, error: `Minimum withdrawal is ${min.toFixed(2)}.` };

  const [beneficiary] = await db.select().from(withdrawalBeneficiaries)
    .where(and(eq(withdrawalBeneficiaries.id, beneficiaryId), eq(withdrawalBeneficiaries.userId, user.id))).limit(1);
  if (!beneficiary) return { ok: false, error: "Select a valid bank account." };

  const fee = dec(amount).mul(feePercent).div(100).plus(feeFlat);
  const totalDebit = dec(amount).plus(fee);
  const net = dec(amount);
  const reference = makeReference("WDR");

  try {
    await db.transaction(async (tx) => {
      const holdEntryId = await holdForWithdrawal(tx, {
        userId: user.id, currency: user.preferredCurrency,
        amount: totalDebit.toFixed(2), reference,
        idempotencyKey: `withdrawal:hold:${reference}`,
      });
      await tx.insert(withdrawals).values({
        reference, userId: user.id, beneficiaryId,
        amount: net.toFixed(2), feeAmount: fee.toFixed(2), netAmount: net.toFixed(2),
        currencyCode: user.preferredCurrency,
        status: "pending", holdEntryId,
      });
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not create withdrawal.";
    if (msg.includes("Insufficient")) return { ok: false, error: "Insufficient available balance for this withdrawal plus fees." };
    return { ok: false, error: msg };
  }

  await notifyEvent(user.id, "withdrawal_submitted", {
    user_name: user.fullName.split(" ")[0] ?? "there",
    transaction_reference: reference, amount: net.toFixed(2), currency: user.preferredCurrency,
    body: `Your withdrawal ${reference} is being reviewed. Funds are reserved until processing completes.`,
  }, { reference });
  revalidatePath("/dashboard/withdrawals");
  revalidatePath("/dashboard/wallet");
  return { ok: true };
}
