import { eq } from "drizzle-orm";
import { db } from "@/db";
import { deposits, paymentWebhookEvents } from "@/db/schema";
import { creditWallet } from "@/lib/fin";
import { dec } from "@/lib/core";
import { notifyEvent } from "@/lib/notify";
import type { PaymentProvider } from "@/lib/payment-provider-types";
import type { VerifiedPayment } from "@/lib/payment-provider-api";
export {
  constantTimeStringEqual,
  verifyFlutterwaveHmac,
  verifyHexHmac,
} from "@/lib/payment-signatures";

const MAX_WEBHOOK_BODY_BYTES = 128 * 1024;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isDepositReference(value: unknown): value is string {
  return typeof value === "string" && /^DEP-[A-Z0-9]{1,20}$/.test(value);
}

export async function readWebhookBody(request: Request): Promise<string> {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_WEBHOOK_BODY_BYTES) throw new RangeError("Webhook payload is too large.");
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_WEBHOOK_BODY_BYTES) {
      await reader.cancel();
      throw new RangeError("Webhook payload is too large.");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function recordPaymentWebhook(input: {
  provider: PaymentProvider;
  eventId: string | null;
  eventType: string;
  payload: unknown;
  signatureOk: boolean;
}): Promise<string> {
  const [event] = await db.insert(paymentWebhookEvents).values({
    provider: input.provider,
    eventId: input.eventId?.slice(0, 120) ?? null,
    eventType: input.eventType.slice(0, 80) || "unknown",
    payload: input.payload as never,
    signatureOk: input.signatureOk,
  }).returning({ id: paymentWebhookEvents.id });
  return event.id;
}

export async function markPaymentWebhookProcessed(id: string, signatureOk?: boolean): Promise<void> {
  await db.update(paymentWebhookEvents).set({
    processed: true,
    processedAt: new Date(),
    ...(signatureOk === undefined ? {} : { signatureOk }),
  }).where(eq(paymentWebhookEvents.id, id));
}

export async function creditVerifiedDeposit(
  provider: PaymentProvider,
  payment: VerifiedPayment,
): Promise<"credited" | "already-processed" | "not-found"> {
  const result = await db.transaction(async (tx) => {
    const [deposit] = await tx.select().from(deposits)
      .where(eq(deposits.reference, payment.reference))
      .limit(1)
      .for("update");
    if (!deposit || deposit.provider !== provider) return "not-found" as const;
    if (deposit.status !== "pending") return "already-processed" as const;
    if (deposit.providerRef && deposit.providerRef !== payment.providerReference) {
      return "already-processed" as const;
    }

    const expectedAmount = deposit.paymentAmount ?? deposit.amount;
    const expectedCurrency = deposit.paymentCurrency ?? deposit.currencyCode;
    const matches = dec(payment.amount).eq(expectedAmount)
      && payment.currency.toUpperCase() === expectedCurrency.toUpperCase();
    if (!matches) {
      await tx.update(deposits).set({ status: "failed", updatedAt: new Date() })
        .where(eq(deposits.id, deposit.id));
      return "already-processed" as const;
    }

    const { entryId } = await creditWallet(tx, {
      userId: deposit.userId,
      currency: deposit.currencyCode,
      amount: deposit.amount,
      reference: deposit.reference,
      type: "deposit",
      memo: `${provider} deposit ${deposit.reference}`,
      contra: {
        code: `cash:${provider}:${deposit.currencyCode}`,
        name: `${provider} payment settlement`,
        type: "asset",
      },
      idempotencyKey: `deposit:${deposit.reference}`,
    });
    await tx.update(deposits).set({
      providerRef: payment.providerReference,
      status: "successful",
      journalEntryId: entryId,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(deposits.id, deposit.id));
    return {
      kind: "credited" as const,
      userId: deposit.userId,
      amount: deposit.amount,
      currency: deposit.currencyCode,
    };
  });

  if (typeof result === "object") {
    await notifyEvent(result.userId, "deposit_confirmed", {
      user_name: "",
      transaction_reference: payment.reference,
      amount: result.amount,
      currency: result.currency,
      body: `Your ${provider} deposit ${payment.reference} was confirmed and your wallet credited.`,
    }, { reference: payment.reference });
    return "credited";
  }
  return result;
}

