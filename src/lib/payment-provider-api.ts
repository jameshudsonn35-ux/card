import type { PaymentProvider } from "@/lib/payment-provider-types";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { currencies } from "@/db/schema";
import Decimal from "decimal.js-light";

export type PaymentInitialization = {
  checkoutUrl: string;
  providerReference: string;
};

export type VerifiedPayment = {
  reference: string;
  providerReference: string;
  amount: string;
  currency: string;
  successful: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function asAmount(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const amount = String(value);
  return /^\d+(?:\.\d{1,8})?$/.test(amount) ? amount : null;
}

function appOrigin(): string {
  const raw = process.env.APP_URL?.trim();
  if (!raw) throw new Error("APP_URL is required for this payment provider.");
  const url = new URL(raw);
  if (
    !["http:", "https:"].includes(url.protocol)
    || url.username
    || url.password
    || url.search
    || url.hash
    || url.pathname !== "/"
    || process.env.NODE_ENV === "production" && url.protocol !== "https:"
  ) {
    throw new Error("APP_URL must be a public HTTPS origin in production.");
  }
  return url.origin;
}

function apiBase(provider: "nowpayments" | "monnify"): string {
  const configured = provider === "nowpayments"
    ? process.env.NOWPAYMENTS_API_BASE_URL
    : process.env.MONNIFY_API_BASE_URL;
  const fallback = provider === "nowpayments"
    ? "https://api.nowpayments.io"
    : "https://api.monnify.com";
  const base = configured || fallback;
  const url = new URL(base);
  const allowedHosts = provider === "nowpayments"
    ? ["api.nowpayments.io", "api-sandbox.nowpayments.io"]
    : ["api.monnify.com", "sandbox.monnify.com"];
  if (url.protocol !== "https:" || !allowedHosts.includes(url.hostname) || url.pathname !== "/") {
    throw new Error(`${provider} API base URL is not allowed.`);
  }
  return url.origin;
}

function checkoutUrl(value: unknown, allowedHost: string): string | null {
  const raw = asString(value);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:"
      || url.hostname !== allowedHost
      || url.port && url.port !== "443"
      || url.username
      || url.password
    ) return null;
    return url.toString();
  } catch {
    return null;
  }
}

async function readProviderJson(response: Response, provider: string): Promise<Record<string, unknown>> {
  const body: unknown = await response.json();
  if (!response.ok || !isRecord(body)) {
    const details = provider === "NOWPayments" ? providerErrorDetails(body) : null;
    throw new Error(
      `${provider} API request failed (${response.status})${details ? `: ${details}` : ""}.`,
    );
  }
  return body;
}

export function providerErrorDetails(body: unknown): string | null {
  if (!isRecord(body)) return null;
  const numericCode = typeof body.code === "number"
    ? String(body.code)
    : typeof body.code === "string" && /^\d{1,8}$/.test(body.code)
      ? body.code
      : null;
  const rawMessage = [body.message, body.error_description, body.error]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0);
  const message = rawMessage
    ?.trim()
    .replace(/["']?(api[-_ ]?key|token|secret|authorization)["']?\s*[:=]\s*["']?[^,\s"'}]+["']?/gi, "$1=[redacted]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .replace(/https?:\/\/\S+/gi, "[url]")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[redacted]")
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, 240);
  const details = [
    numericCode ? `code=${numericCode}` : null,
    message ? `message=${message}` : null,
  ].filter((value): value is string => value !== null);
  return details.length ? details.join("; ") : null;
}

export async function initializeProviderPayment(input: {
  provider: PaymentProvider;
  reference: string;
  amount: string;
  paystackMinorAmount?: string;
  currency: string;
  email: string;
  customerName: string;
}): Promise<PaymentInitialization> {
  const appUrl = appOrigin();

  switch (input.provider) {
    case "paystack": {
      const secret = process.env.PAYSTACK_SECRET_KEY;
      if (!secret) throw new Error("Paystack is not configured.");
      const callbackUrl = new URL("/dashboard/wallet", appUrl);
      callbackUrl.searchParams.set("deposit", input.reference);
      const response = await fetch("https://api.paystack.co/transaction/initialize", {
        method: "POST",
        headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({
          email: input.email,
          amount: Number(input.paystackMinorAmount),
          reference: input.reference,
          currency: input.currency,
          callback_url: callbackUrl.toString(),
          metadata: { kind: "deposit" },
        }),
      });
      const body = await readProviderJson(response, "Paystack");
      const data = isRecord(body.data) ? body.data : null;
      const providerReference = data && asString(data.reference);
      const url = data && checkoutUrl(data.authorization_url, "checkout.paystack.com");
      if (body.status !== true || providerReference !== input.reference || !url) {
        throw new Error("Paystack returned an invalid checkout response.");
      }
      return { checkoutUrl: url, providerReference };
    }

    case "nowpayments": {
      const apiKey = process.env.NOWPAYMENTS_API_KEY;
      const ipnSecret = process.env.NOWPAYMENTS_IPN_SECRET;
      if (!apiKey || !ipnSecret) throw new Error("NOWPayments is not configured.");
      const base = apiBase("nowpayments");
      const response = await fetch(`${base}/v1/invoice`, {
        method: "POST",
        headers: { "x-api-key": apiKey, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({
          price_amount: Number(input.amount),
          price_currency: input.currency.toLowerCase(),
          order_id: input.reference,
          order_description: "CardNova wallet deposit",
          ipn_callback_url: `${appUrl}/api/webhooks/nowpayments`,
          success_url: `${appUrl}/dashboard/wallet?deposit=${encodeURIComponent(input.reference)}`,
          cancel_url: `${appUrl}/dashboard/wallet`,
          is_fixed_rate: true,
        }),
      });
      const body = await readProviderJson(response, "NOWPayments");
      const providerReference = body.id === undefined ? null : String(body.id);
      const url = checkoutUrl(body.invoice_url, "nowpayments.io");
      if (!providerReference || providerReference.length > 120) {
        throw new Error("NOWPayments returned an invalid invoice ID.");
      }
      if (!url) throw new Error("NOWPayments returned an invalid invoice URL.");
      return { checkoutUrl: url, providerReference };
    }

    case "flutterwave": {
      const secret = process.env.FLW_SECRET_KEY;
      if (!secret) throw new Error("Flutterwave is not configured.");
      const response = await fetch("https://api.flutterwave.com/v3/payments", {
        method: "POST",
        headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({
          tx_ref: input.reference,
          amount: Number(input.amount),
          currency: input.currency,
          redirect_url: `${appUrl}/dashboard/wallet?deposit=${encodeURIComponent(input.reference)}`,
          customer: { email: input.email, name: input.customerName || input.email },
          customizations: { title: "CardNova wallet deposit" },
        }),
      });
      const body = await readProviderJson(response, "Flutterwave");
      const data = isRecord(body.data) ? body.data : null;
      const providerReference = data && asString(data.tx_ref);
      const url = data && checkoutUrl(data.link, "checkout.flutterwave.com");
      if (body.status !== "success" || providerReference !== input.reference || !url) {
        throw new Error("Flutterwave returned an invalid checkout response.");
      }
      return { checkoutUrl: url, providerReference };
    }

    case "monnify": {
      const apiKey = process.env.MONNIFY_API_KEY;
      const secret = process.env.MONNIFY_SECRET_KEY;
      const contractCode = process.env.MONNIFY_CONTRACT_CODE;
      if (!apiKey || !secret || !contractCode) throw new Error("Monnify is not configured.");
      const base = apiBase("monnify");
      const authResponse = await fetch(`${base}/api/v1/auth/login`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${apiKey}:${secret}`).toString("base64")}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(15_000),
      });
      const authBody = await readProviderJson(authResponse, "Monnify");
      const authData = isRecord(authBody.responseBody) ? authBody.responseBody : null;
      const accessToken = authData && asString(authData.accessToken);
      if (authBody.requestSuccessful !== true || !accessToken) {
        throw new Error("Monnify authentication failed.");
      }

      const response = await fetch(`${base}/api/v1/merchant/transactions/init-transaction`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({
          amount: Number(input.amount),
          currencyCode: input.currency,
          customerEmail: input.email,
          customerName: input.customerName || input.email,
          paymentReference: input.reference,
          paymentDescription: "CardNova wallet deposit",
          contractCode,
          redirectUrl: `${appUrl}/dashboard/wallet?deposit=${encodeURIComponent(input.reference)}`,
        }),
      });
      const body = await readProviderJson(response, "Monnify");
      const data = isRecord(body.responseBody) ? body.responseBody : null;
      const providerReference = data && asString(data.paymentReference);
      const url = data && checkoutUrl(data.checkoutUrl, "checkout.monnify.com");
      if (
        body.requestSuccessful !== true
        || body.responseCode !== "0"
        || providerReference !== input.reference
        || !url
      ) {
        throw new Error("Monnify returned an invalid checkout response.");
      }
      return { checkoutUrl: url, providerReference };
    }
  }
}

export async function verifyPaystackPayment(reference: string): Promise<VerifiedPayment | null> {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error("Paystack is not configured.");
  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    { headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(15_000) },
  );
  const body = await readProviderJson(response, "Paystack");
  const data = isRecord(body.data) ? body.data : null;
  if (!data || data.status !== "success" || data.reference !== reference) return null;
  const amount = asAmount(data.amount);
  const currency = asString(data.currency)?.toUpperCase();
  if (!currency) return null;
  const [currencyRow] = currency
    ? await db.select({ decimals: currencies.decimals }).from(currencies)
      .where(eq(currencies.code, currency)).limit(1)
    : [];
  const minorAmount = amount ? Number(amount) : Number.NaN;
  if (!currencyRow || !Number.isSafeInteger(minorAmount)) return null;
  return {
    reference,
    providerReference: reference,
    amount: new Decimal(minorAmount).div(10 ** currencyRow.decimals).toFixed(currencyRow.decimals),
    currency,
    successful: true,
  };
}

export async function verifyNowPaymentsPayment(paymentId: string): Promise<VerifiedPayment | null> {
  const apiKey = process.env.NOWPAYMENTS_API_KEY;
  if (!apiKey) throw new Error("NOWPayments is not configured.");
  const response = await fetch(`${apiBase("nowpayments")}/v1/payment/${encodeURIComponent(paymentId)}`, {
    headers: { "x-api-key": apiKey },
    signal: AbortSignal.timeout(15_000),
  });
  const body = await readProviderJson(response, "NOWPayments");
  const reference = asString(body.order_id);
  if (body.payment_id !== undefined && String(body.payment_id) !== paymentId) return null;
  const invoiceId = body.invoice_id === undefined ? null : String(body.invoice_id);
  const amount = asAmount(body.price_amount);
  const currency = asString(body.price_currency)?.toUpperCase();
  if (!reference || !invoiceId || !amount || !currency) return null;
  return {
    reference,
    providerReference: invoiceId,
    amount,
    currency,
    successful: body.payment_status === "finished",
  };
}

export async function verifyFlutterwavePayment(transactionId: string): Promise<VerifiedPayment | null> {
  const secret = process.env.FLW_SECRET_KEY;
  if (!secret) throw new Error("Flutterwave is not configured.");
  const response = await fetch(
    `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`,
    { headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(15_000) },
  );
  const body = await readProviderJson(response, "Flutterwave");
  const data = isRecord(body.data) ? body.data : null;
  if (!data) return null;
  if (data.id !== undefined && String(data.id) !== transactionId) return null;
  const reference = asString(data.tx_ref);
  const providerReference = data.tx_ref === undefined ? null : String(data.tx_ref);
  const amount = asAmount(data.amount);
  const currency = asString(data.currency)?.toUpperCase();
  if (!reference || !providerReference || !amount || !currency) return null;
  return {
    reference,
    providerReference,
    amount,
    currency,
    successful: data.status === "successful",
  };
}

export async function verifyMonnifyPayment(reference: string): Promise<VerifiedPayment | null> {
  const apiKey = process.env.MONNIFY_API_KEY;
  const secret = process.env.MONNIFY_SECRET_KEY;
  if (!apiKey || !secret) throw new Error("Monnify is not configured.");
  const base = apiBase("monnify");
  const authResponse = await fetch(`${base}/api/v1/auth/login`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${apiKey}:${secret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(15_000),
  });
  const authBody = await readProviderJson(authResponse, "Monnify");
  const authData = isRecord(authBody.responseBody) ? authBody.responseBody : null;
  const accessToken = authData && asString(authData.accessToken);
  if (authBody.requestSuccessful !== true || !accessToken) {
    throw new Error("Monnify authentication failed.");
  }

  const query = new URLSearchParams({ paymentReference: reference });
  const response = await fetch(`${base}/api/v2/merchant/transactions/query?${query}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(15_000),
  });
  const body = await readProviderJson(response, "Monnify");
  if (body.requestSuccessful !== true) return null;
  const data = isRecord(body.responseBody) ? body.responseBody : null;
  if (!data) return null;
  const paymentReference = asString(data.paymentReference);
  const amount = asAmount(data.amountPaid);
  const currency = asString(data.currencyCode)?.toUpperCase();
  if (!paymentReference || !amount || !currency) return null;
  return {
    reference: paymentReference,
    providerReference: paymentReference,
    amount,
    currency,
    successful: data.paymentStatus === "PAID",
  };
}
