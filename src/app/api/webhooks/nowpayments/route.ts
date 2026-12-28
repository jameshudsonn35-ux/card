import { NextResponse } from "next/server";
import {
  creditVerifiedDeposit,
  isDepositReference,
  isRecord,
  markPaymentWebhookProcessed,
  readWebhookBody,
  recordPaymentWebhook,
  verifyHexHmac,
} from "@/lib/payment-webhooks";
import { verifyNowPaymentsPayment } from "@/lib/payment-provider-api";

export const runtime = "nodejs";

function payloadSignature(payload: Record<string, unknown>, secret: string, signature: string) {
  const sortedPayload = Object.fromEntries(
    Object.keys(payload).sort().map((key) => [key, payload[key]]),
  );
  return verifyHexHmac(secret, JSON.stringify(sortedPayload), signature, "sha512");
}

export async function POST(request: Request) {
  const secret = process.env.NOWPAYMENTS_IPN_SECRET;
  if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  let rawBody: string;
  try {
    rawBody = await readWebhookBody(request);
  } catch (error) {
    const tooLarge = error instanceof RangeError;
    return NextResponse.json({ error: tooLarge ? "Payload too large" : "Invalid payload" }, { status: tooLarge ? 413 : 400 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  if (!isRecord(payload)) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });

  const signature = request.headers.get("x-nowpayments-sig") ?? "";
  const signatureOk = payloadSignature(payload, secret, signature);
  if (!signatureOk) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  const paymentIdValue = payload.payment_id;
  const paymentId = typeof paymentIdValue === "number" && Number.isSafeInteger(paymentIdValue) && paymentIdValue > 0
    ? String(paymentIdValue)
    : typeof paymentIdValue === "string" && /^\d{1,30}$/.test(paymentIdValue)
      ? paymentIdValue
      : null;
  const reference = isDepositReference(payload.order_id) ? payload.order_id : null;
  const eventId = paymentId ?? (typeof payload.invoice_id === "string" ? payload.invoice_id : null);
  const eventType = typeof payload.payment_status === "string" ? payload.payment_status : "unknown";
  const eventLogId = await recordPaymentWebhook({
    provider: "nowpayments",
    eventId,
    eventType,
    payload,
    signatureOk: true,
  });

  if (!paymentId || !reference || payload.payment_status !== "finished") {
    await markPaymentWebhookProcessed(eventLogId);
    return NextResponse.json({ received: true });
  }

  const payment = await verifyNowPaymentsPayment(paymentId);
  if (!payment?.successful || payment.reference !== reference) {
    await markPaymentWebhookProcessed(eventLogId);
    return NextResponse.json({ received: true });
  }

  const result = await creditVerifiedDeposit("nowpayments", payment);
  if (result === "not-found") {
    return NextResponse.json({ error: "Deposit not found yet" }, { status: 503 });
  }
  await markPaymentWebhookProcessed(eventLogId);
  return NextResponse.json({ received: true });
}
