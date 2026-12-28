"use server";

import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";
import { eq, and, desc, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  sellOrders, sellOrderImages, sellOrderStatusHistories, buyOrders, buyOrderItems,
  giftCardInventory, giftCardBrands, giftCardRates,
} from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { makeReference, encrypt, decrypt, money, dec } from "@/lib/core";
import { findRate, convertAmount } from "@/lib/quotes";
import { debitWallet } from "@/lib/fin";
import { notify, notifyEvent } from "@/lib/notify";
import { maybeRewardReferral } from "@/actions/auth";
import type { ActionResult } from "@/actions/auth";

export type QuoteActionResult = Awaited<ReturnType<typeof getQuoteAction>>;

// ---------- Live rate quote (used by calculator + trade forms) ----------
export async function getQuoteAction(input: {
  brandId: string;
  countryId: number;
  format: "physical" | "ecode";
  amount: string;
  direction: "sell" | "buy";
  displayCurrency: string;
}) {
  const { buildQuote } = await import("@/lib/quotes");
  return buildQuote(input);
}

// ---------- File upload validation ----------
const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp",
};
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

async function savePrivateUpload(file: File): Promise<{ filePath: string; mime: string; size: number } | { error: string }> {
  if (file.size > MAX_FILE_SIZE) return { error: "File exceeds the 5MB limit." };
  const declared = ALLOWED_MIME[file.type];
  if (!declared) return { error: "Only JPG, PNG or WebP images are allowed." };
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.length === 0 || buf.length > MAX_FILE_SIZE) return { error: "The uploaded file is invalid." };

  let encoded: Buffer;
  try {
    const image = sharp(buf, { failOn: "error" });
    const metadata = await image.metadata();
    const format = metadata.format === "jpeg" ? "jpeg" : metadata.format === "png" ? "png" : metadata.format === "webp" ? "webp" : null;
    if (!format || file.type !== `image/${format === "jpeg" ? "jpeg" : format}`) {
      return { error: "The uploaded file is not a valid image." };
    }
    encoded = await image.rotate().toFormat(format, { quality: 90 }).toBuffer();
  } catch {
    return { error: "The uploaded file is not a valid image." };
  }

  const dir = path.join(process.cwd(), "data", "uploads");
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomUUID()}${declared}`;
  await fs.writeFile(path.join(dir, name), encoded);
  return { filePath: `data/uploads/${name}`, mime: file.type, size: encoded.length };
}

// ---------- Sell: submit trade ----------
export async function submitSellOrderAction(formData: FormData): Promise<ActionResult & { reference?: string }> {
  const user = await requireUser("/sell");
  const brandId = String(formData.get("brandId") ?? "");
  const countryId = Number(formData.get("countryId") ?? 0);
  const format = String(formData.get("format") ?? "") as "physical" | "ecode";
  const amountRaw = String(formData.get("amount") ?? "");
  const cardCode = String(formData.get("cardCode") ?? "").trim();
  const serialNumber = String(formData.get("serialNumber") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 1000);
  const image = formData.get("image");

  if (!brandId || !countryId || !["physical", "ecode"].includes(format)) {
    return { ok: false, error: "Please complete all card selection steps." };
  }
  if (!dec(amountRaw || "0").gt(0)) return { ok: false, error: "Enter a valid gift card balance." };

  const [brand] = await db.select().from(giftCardBrands).where(eq(giftCardBrands.id, brandId)).limit(1);
  if (!brand || !brand.active || !brand.sellEnabled) return { ok: false, error: "This brand is not available for selling." };

  const amount = money(amountRaw);
  const rate = await findRate(brandId, countryId, format, amount);
  if (!rate) return { ok: false, error: "No active rate for this card, country and amount range." };

  // Required fields depend on format (database-driven could extend this)
  if (format === "ecode" && cardCode.length < 4) {
    return { ok: false, error: "Enter the gift card code for e-code submissions." };
  }
  if (format === "ecode" && image instanceof File && image.size > 0) {
    return { ok: false, error: "E-code submissions do not accept a gift card image." };
  }
  if (format === "physical" && (!(image instanceof File) || image.size === 0)) {
    return { ok: false, error: "Upload a clear photo of the gift card." };
  }

  // Rate snapshot at submission time (quote locking)
  const payoutGross = dec(amount).mul(dec(rate.sellRate));
  const fee = dec(rate.flatFee);
  const payoutInRateCcy = payoutGross.minus(fee).gt(0) ? payoutGross.minus(fee) : dec(0);
  const payoutCurrency = user.preferredCurrency;
  const fx = await convertAmount(payoutInRateCcy.toFixed(2), rate.currencyCode, payoutCurrency);
  if (!fx) return { ok: false, error: "Currency conversion unavailable. Please try again later." };

  let saved: { filePath: string; mime: string; size: number } | null = null;
  if (image instanceof File && image.size > 0) {
    const result = await savePrivateUpload(image);
    if ("error" in result) return { ok: false, error: result.error };
    saved = result;
  }

  const receipt = formData.get("receipt");
  let savedReceipt: { filePath: string; mime: string; size: number } | null = null;
  if (receipt instanceof File && receipt.size > 0) {
    const r = await savePrivateUpload(receipt);
    if ("error" in r) return { ok: false, error: r.error };
    savedReceipt = r;
  }

  // Duplicate detection: same user, same brand, same code within 30 days
  let duplicate = false;
  if (cardCode) {
    const recent = await db.select({ id: sellOrders.id, cardCodeEncrypted: sellOrders.cardCodeEncrypted })
      .from(sellOrders)
      .where(and(eq(sellOrders.brandId, brandId), sql`${sellOrders.cardCodeEncrypted} IS NOT NULL`))
      .orderBy(desc(sellOrders.createdAt)).limit(200);
    for (const r of recent) {
      try {
        if (r.cardCodeEncrypted && decrypt(r.cardCodeEncrypted) === cardCode) { duplicate = true; break; }
      } catch { /* ignore */ }
    }
  }
  if (duplicate) return { ok: false, error: "This gift card appears to have been submitted before. Duplicate submissions are not allowed." };

  const reference = makeReference("SELL");
  await db.transaction(async (tx) => {
    const [order] = await tx.insert(sellOrders).values({
      reference, userId: user.id, brandId, countryId, format,
      amount, currencyCode: rate.currencyCode,
      rateApplied: rate.sellRate,
      feeAmount: fee.toFixed(2),
      payoutAmount: fx, payoutCurrency,
      fxRate: dec(fx).div(payoutInRateCcy.gt(0) ? payoutInRateCcy : 1).toFixed(8),
      status: "submitted",
      cardCodeEncrypted: cardCode ? encrypt(cardCode) : null,
      serialNumber: serialNumber || null,
      notes: notes || null,
    }).returning({ id: sellOrders.id });
    if (saved && image instanceof File) {
      await tx.insert(sellOrderImages).values({
        orderId: order.id, filePath: saved.filePath,
        originalName: image.name.slice(0, 200), mime: saved.mime, size: saved.size, kind: "card",
      });
    }
    if (savedReceipt && receipt instanceof File) {
      await tx.insert(sellOrderImages).values({
        orderId: order.id, filePath: savedReceipt.filePath,
        originalName: receipt.name.slice(0, 200), mime: savedReceipt.mime, size: savedReceipt.size, kind: "receipt",
      });
    }
    await tx.insert(sellOrderStatusHistories).values({
      orderId: order.id, fromStatus: null, toStatus: "submitted", actorId: user.id,
      note: "Trade submitted by customer",
    });
  });

  await notifyEvent(user.id, "sell_submitted", {
    user_name: user.fullName.split(" ")[0] ?? "there",
    transaction_reference: reference,
    gift_card_name: brand.name,
    amount, currency: rate.currencyCode,
    body: `Your ${brand.name} trade ${reference} was submitted and is awaiting verification.`,
  }, { reference });
  revalidatePath("/dashboard/sell/orders");
  return { ok: true, reference };
}

// ---------- Buy: wallet checkout with atomic inventory reservation ----------
export async function createBuyOrderAction(input: {
  brandId: string; countryId: number; denomination: string; quantity: number;
}): Promise<ActionResult & { reference?: string }> {
  const user = await requireUser("/buy");
  const { brandId, countryId } = input;
  const quantity = Math.min(Math.max(1, Math.floor(input.quantity)), 5);
  const denomination = money(input.denomination);
  if (!dec(denomination).gt(0)) return { ok: false, error: "Select a denomination." };

  const [brand] = await db.select().from(giftCardBrands).where(eq(giftCardBrands.id, brandId)).limit(1);
  if (!brand || !brand.active || !brand.buyEnabled) return { ok: false, error: "This brand is not available for purchase." };

  const rate = await findRate(brandId, countryId, "ecode", denomination)
    ?? await findRate(brandId, countryId, "physical", denomination);
  if (!rate) return { ok: false, error: "Pricing unavailable for this card right now." };

  const unitPriceFace = dec(denomination).mul(dec(rate.buyRate)).toFixed(2);
  const fee = "0";
  const totalFace = dec(unitPriceFace).mul(quantity).plus(fee).toFixed(2);

  // Charge the customer's preferred-currency wallet, converting at reference FX.
  const payCurrency = user.preferredCurrency;
  const convertedUnit = await convertAmount(unitPriceFace, rate.currencyCode, payCurrency);
  const convertedTotal = await convertAmount(totalFace, rate.currencyCode, payCurrency);
  if (!convertedUnit || !convertedTotal) {
    return { ok: false, error: "Currency conversion unavailable. Please try again later." };
  }
  const unitPrice = convertedUnit;
  const total = convertedTotal;

  const reference = makeReference("BUY");
  let orderId = "";

  try {
    await db.transaction(async (tx) => {
      // Reserve inventory atomically with row locks — never sell the same card twice.
      const invRows = await tx.execute(sql`
        SELECT id FROM gift_card_inventory
        WHERE brand_id = ${brandId} AND country_id = ${countryId}
          AND denomination = ${denomination} AND status = 'available'
        ORDER BY created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT ${quantity}
      `);
      const ids = (invRows.rows as { id: string }[]).map((r) => r.id);
      if (ids.length < quantity) {
        throw new Error(`Only ${ids.length} card(s) left at this denomination. Reduce the quantity or check back soon.`);
      }

      const { entryId } = await debitWallet(tx, {
        userId: user.id, currency: payCurrency, amount: total,
        reference, type: "purchase",
        memo: `Gift card purchase ${brand.name} x${quantity} (${rate.currencyCode} ${totalFace})`,
        contra: { code: `revenue:cards:${payCurrency}`, name: "Gift card sales", type: "revenue" },
        idempotencyKey: `buy:${reference}`,
      });

      const [order] = await tx.insert(buyOrders).values({
        reference, userId: user.id, brandId, countryId, denomination,
        quantity, unitPrice, feeAmount: fee, totalAmount: total, currencyCode: payCurrency,
        status: "fulfilled", paymentMethod: "wallet", deliveryType: "instant",
        walletEntryId: entryId, deliveredAt: new Date(),
      }).returning({ id: buyOrders.id });
      orderId = order.id;

      for (const invId of ids) {
        await tx.update(giftCardInventory)
          .set({ status: "sold", orderId: order.id, soldAt: new Date() })
          .where(eq(giftCardInventory.id, invId));
        await tx.insert(buyOrderItems).values({
          orderId: order.id, inventoryId: invId, denomination, price: unitPrice,
        });
      }
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Purchase failed.";
    if (msg.includes("Insufficient")) return { ok: false, error: "Insufficient wallet balance. Fund your wallet to continue." };
    return { ok: false, error: msg };
  }

  await notifyEvent(user.id, "buy_completed", {
    user_name: user.fullName.split(" ")[0] ?? "there",
    transaction_reference: reference,
    gift_card_name: brand.name,
    amount: total, currency: payCurrency,
    body: `Your ${brand.name} gift card (${reference}) is ready. View it under Orders.`,
  }, { reference });

  // Referral reward on first qualifying completed trade
  await maybeRewardReferral({
    referredId: user.id, sourceReference: reference,
    qualifyingAmount: total, currency: payCurrency,
  });

  revalidatePath("/dashboard/buy");
  revalidatePath("/dashboard/transactions");
  return { ok: true, reference };
}

// ---------- Reveal purchased codes (authorized + audited) ----------
export async function revealBuyOrderAction(orderReference: string): Promise<
  { ok: true; items: { code: string; pin: string | null; denomination: string; currency: string }[] } | { ok: false; error: string }
> {
  const user = await requireUser();
  const [order] = await db.select().from(buyOrders).where(eq(buyOrders.reference, orderReference)).limit(1);
  if (!order || order.userId !== user.id) return { ok: false, error: "Order not found." };
  if (order.status !== "fulfilled") return { ok: false, error: "This order has not been fulfilled." };

  const items = await db.select({
    itemId: buyOrderItems.id, inventoryId: buyOrderItems.inventoryId,
    denomination: buyOrderItems.denomination,
    code: giftCardInventory.codeEncrypted, pin: giftCardInventory.pinEncrypted,
    currency: giftCardInventory.currencyCode,
  }).from(buyOrderItems)
    .leftJoin(giftCardInventory, eq(giftCardInventory.id, buyOrderItems.inventoryId))
    .where(eq(buyOrderItems.orderId, order.id));

  const { giftCardDeliveries } = await import("@/db/schema");
  const out: { code: string; pin: string | null; denomination: string; currency: string }[] = [];
  for (const it of items) {
    if (!it.inventoryId || !it.code) continue;
    out.push({
      code: decrypt(it.code),
      pin: it.pin ? decrypt(it.pin) : null,
      denomination: it.denomination,
      currency: it.currency ?? order.currencyCode,
    });
    await db.insert(giftCardDeliveries).values({
      orderId: order.id, inventoryId: it.inventoryId, revealedBy: user.id,
    }).catch(() => {});
  }
  if (!out.length) return { ok: false, error: "No delivered codes found for this order." };
  return { ok: true, items: out };
}

// ---------- Public catalog query helpers ----------
export async function getMarketplaceData() {
  const brands = await db.select({
    id: giftCardBrands.id, name: giftCardBrands.name, slug: giftCardBrands.slug,
    color: giftCardBrands.color, textColor: giftCardBrands.textColor,
    imageUrl: giftCardBrands.imageUrl,
    description: giftCardBrands.description, categoryId: giftCardBrands.categoryId,
    buyEnabled: giftCardBrands.buyEnabled,
  }).from(giftCardBrands).where(and(eq(giftCardBrands.active, true), eq(giftCardBrands.buyEnabled, true)));

  const inventoryAgg = await db.execute(sql`
    SELECT i.brand_id AS "brandId", i.country_id AS "countryId",
           i.denomination::text AS "denomination", COUNT(*)::int AS "count"
    FROM gift_card_inventory i
    WHERE i.status = 'available'
    GROUP BY i.brand_id, i.country_id, i.denomination
  `);

  const rates = await db.select({
    brandId: giftCardRates.brandId, countryId: giftCardRates.countryId,
    currencyCode: giftCardRates.currencyCode, buyRate: giftCardRates.buyRate,
    minAmount: giftCardRates.minAmount, maxAmount: giftCardRates.maxAmount,
  }).from(giftCardRates).where(eq(giftCardRates.active, true));

  return {
    brands,
    inventory: inventoryAgg.rows as { brandId: string; countryId: number; denomination: string; count: number }[],
    rates,
  };
}
