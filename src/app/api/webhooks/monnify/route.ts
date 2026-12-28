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
import { verifyMonnifyPayment } from "@/lib/payment-provider-api";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.MONNIFY_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const baseUrl = process.env.MONNIFY_API_BASE_URL || "https://api.monnify.com";
  let sandbox = false;
  try {
    sandbox = new URL(baseUrl).hostname === "sandbox.monnify.com";
  } catch {
    return NextResponse.json({ error: "Invalid Monnify configuration" }, { status: 503 });
  }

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

  const signature = request.headers.get("monnify-signature") ?? "";
  const signatureOk = signature
    ? verifyHexHmac(secret, rawBody, signature, "sha512")
    : sandbox;
  if (!signatureOk) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  const eventData = isRecord(payload.eventData) ? payload.eventData : null;
  const reference = eventData && isDepositReference(eventData.paymentReference)
    ? eventData.paymentReference
    : null;
  const eventType = typeof payload.eventType === "string" ? payload.eventType : "unknown";
  const eventLogId = await recordPaymentWebhook({
    provider: "monnify",
    eventId: eventData && typeof eventData.transactionReference === "string"
      ? eventData.transactionReference
      : reference,
    eventType,
    payload,
    signatureOk: true,
  });

  if (!reference || eventType !== "SUCCESSFUL_TRANSACTION") {
    await markPaymentWebhookProcessed(eventLogId);
    return NextResponse.json({ received: true });
  }

  const payment = await verifyMonnifyPayment(reference);
  if (!payment?.successful || payment.reference !== reference) {
    await markPaymentWebhookProcessed(eventLogId);
    return NextResponse.json({ received: true });
  }

  const result = await creditVerifiedDeposit("monnify", payment);
  if (result === "not-found") {
    return NextResponse.json({ error: "Deposit not found yet" }, { status: 503 });
  }
  await markPaymentWebhookProcessed(eventLogId);
  return NextResponse.json({ received: true });
}
