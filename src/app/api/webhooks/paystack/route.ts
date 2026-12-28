import { NextResponse } from "next/server";
import { verifyPaystackPayment } from "@/lib/payment-provider-api";
import {
  creditVerifiedDeposit,
  isDepositReference,
  isRecord,
  markPaymentWebhookProcessed,
  readWebhookBody,
  recordPaymentWebhook,
  verifyHexHmac,
} from "@/lib/payment-webhooks";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  let rawBody: string;
  try {
    rawBody = await readWebhookBody(req);
  } catch (error) {
    const tooLarge = error instanceof RangeError;
    return NextResponse.json({ error: tooLarge ? "Payload too large" : "Invalid payload" }, { status: tooLarge ? 413 : 400 });
  }

  let event: unknown;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  if (!isRecord(event)) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });

  const signature = req.headers.get("x-paystack-signature") ?? "";
  if (!verifyHexHmac(secret, rawBody, signature, "sha512")) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const data = isRecord(event.data) ? event.data : null;
  const reference = data && isDepositReference(data.reference) ? data.reference : null;
  const eventLogId = await recordPaymentWebhook({
    provider: "paystack",
    eventId: reference,
    eventType: typeof event.event === "string" ? event.event : "unknown",
    payload: event,
    signatureOk: true,
  });

  if (event.event !== "charge.success" || !reference) {
    await markPaymentWebhookProcessed(eventLogId);
    return NextResponse.json({ received: true });
  }

  const payment = await verifyPaystackPayment(reference);
  if (!payment?.successful) {
    await markPaymentWebhookProcessed(eventLogId);
    return NextResponse.json({ received: true });
  }
  const result = await creditVerifiedDeposit("paystack", payment);
  if (result === "not-found") {
    return NextResponse.json({ error: "Deposit not found yet" }, { status: 503 });
  }
  await markPaymentWebhookProcessed(eventLogId);

  return NextResponse.json({ received: true });
}
