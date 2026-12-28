import { NextResponse } from "next/server";
import {
  constantTimeStringEqual,
  creditVerifiedDeposit,
  isDepositReference,
  isRecord,
  markPaymentWebhookProcessed,
  readWebhookBody,
  recordPaymentWebhook,
  verifyFlutterwaveHmac,
} from "@/lib/payment-webhooks";
import { verifyFlutterwavePayment } from "@/lib/payment-provider-api";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.FLW_SECRET_KEY;
  const secretHash = process.env.FLW_WEBHOOK_SECRET_HASH;
  if (!secret || !secretHash) return NextResponse.json({ error: "Not configured" }, { status: 503 });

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

  const signature = request.headers.get("flutterwave-signature") ?? "";
  const legacyHash = request.headers.get("verif-hash") ?? "";
  const signatureOk = signature
    ? verifyFlutterwaveHmac(rawBody, secretHash, signature)
    : constantTimeStringEqual(secretHash, legacyHash);
  if (!signatureOk) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  const data = isRecord(payload.data) ? payload.data : null;
  const transactionId = data && (
    typeof data.id === "number" && Number.isSafeInteger(data.id) && data.id > 0
      ? String(data.id)
      : typeof data.id === "string" && /^\d{1,30}$/.test(data.id)
        ? data.id
        : null
  );
  const reference = data && isDepositReference(data.tx_ref) ? data.tx_ref : null;
  const eventType = typeof payload.event === "string" ? payload.event : "unknown";
  const eventLogId = await recordPaymentWebhook({
    provider: "flutterwave",
    eventId: transactionId ?? reference,
    eventType,
    payload,
    signatureOk: true,
  });

  if (!transactionId || !reference || eventType !== "charge.completed") {
    await markPaymentWebhookProcessed(eventLogId);
    return NextResponse.json({ received: true });
  }

  const payment = await verifyFlutterwavePayment(transactionId);
  if (!payment?.successful || payment.reference !== reference) {
    await markPaymentWebhookProcessed(eventLogId);
    return NextResponse.json({ received: true });
  }

  const result = await creditVerifiedDeposit("flutterwave", payment);
  if (result === "not-found") {
    return NextResponse.json({ error: "Deposit not found yet" }, { status: 503 });
  }
  await markPaymentWebhookProcessed(eventLogId);
  return NextResponse.json({ received: true });
}
