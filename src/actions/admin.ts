"use server";

import { eq, and, desc } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  users, sellOrders, sellOrderStatusHistories, deposits, withdrawals, withdrawalBeneficiaries,
  giftCardCategories, giftCardBrands, giftCardBrandCountries, giftCardRates, giftCardRateHistories,
  giftCardInventory, countries, currencies, exchangeRates,
  websitePages, faqs, testimonials, blogPosts, buyOrders, buyOrderItems,
} from "@/db/schema";
import { requireStaff, hasPerm } from "@/lib/auth";
import { encrypt, money, dec, makeReference, slugify } from "@/lib/core";
import { creditWallet, releaseWithdrawalHold, settleWithdrawal } from "@/lib/fin";
import { notify, notifyEvent, audit } from "@/lib/notify";
import { setSetting } from "@/lib/quotes";
import { maybeRewardReferral } from "@/actions/auth";
import type { ActionResult } from "@/actions/auth";

function guard(role: string, perm: string) {
  if (!hasPerm(role, perm)) throw new Error("You do not have permission for this action.");
}

// ============ SELL ORDER OPERATIONS ============
export async function setSellOrderStatusAction(orderId: string, toStatus: string, note?: string): Promise<ActionResult> {
  const staff = await requireStaff(["sell_orders.verify"]);
  const allowed = ["under_review", "awaiting_info", "verification"];
  if (!allowed.includes(toStatus)) return { ok: false, error: "Invalid status transition." };
  const [order] = await db.select().from(sellOrders).where(eq(sellOrders.id, orderId)).limit(1);
  if (!order) return { ok: false, error: "Order not found." };
  if (["approved", "rejected", "completed", "cancelled"].includes(order.status)) {
    return { ok: false, error: "This order is already finalized." };
  }
  await db.transaction(async (tx) => {
    await tx.update(sellOrders).set({ status: toStatus as never, updatedAt: new Date() }).where(eq(sellOrders.id, orderId));
    await tx.insert(sellOrderStatusHistories).values({
      orderId, fromStatus: order.status, toStatus, actorId: staff.id, note: note ?? null,
    });
  });
  if (toStatus === "awaiting_info") {
    await notifyEvent(order.userId, "sell_info_requested", {
      user_name: "", transaction_reference: order.reference, gift_card_name: "",
      body: `We need more information for trade ${order.reference}. ${note ?? "Please check the order page."}`,
    }, { reference: order.reference });
  }
  await audit(staff.id, `sell_order.${toStatus}`, "sell_order", orderId, { note });
  revalidatePath(`/admin/sell-orders/${orderId}`);
  return { ok: true };
}

export async function approveSellOrderAction(orderId: string): Promise<ActionResult> {
  const staff = await requireStaff(["sell_orders.approve"]);
  const [order] = await db.select().from(sellOrders).where(eq(sellOrders.id, orderId)).limit(1);
  if (!order) return { ok: false, error: "Order not found." };
  if (["approved", "completed"].includes(order.status)) return { ok: false, error: "Already approved." };
  if (["rejected", "cancelled"].includes(order.status)) return { ok: false, error: "Order was finalized." };

  try {
    await db.transaction(async (tx) => {
      const { entryId } = await creditWallet(tx, {
        userId: order.userId, currency: order.payoutCurrency, amount: order.payoutAmount,
        reference: order.reference, type: "sale_credit",
        memo: `Gift card sale payout ${order.reference}`,
        contra: { code: `cards:cogs:${order.payoutCurrency}`, name: "Gift card cost of sales", type: "expense" },
        idempotencyKey: `sell-credit:${order.reference}`,
        createdBy: staff.id,
      });
      await tx.update(sellOrders).set({
        status: "approved", reviewedBy: staff.id, reviewedAt: new Date(),
        walletEntryId: entryId, updatedAt: new Date(),
      }).where(eq(sellOrders.id, orderId));
      await tx.insert(sellOrderStatusHistories).values({
        orderId, fromStatus: order.status, toStatus: "approved", actorId: staff.id,
        note: "Verified and wallet credited",
      });
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Approval failed." };
  }

  const [brand] = await db.select({ name: giftCardBrands.name }).from(giftCardBrands).where(eq(giftCardBrands.id, order.brandId)).limit(1);
  await notifyEvent(order.userId, "sell_approved", {
    user_name: "", transaction_reference: order.reference, gift_card_name: brand?.name ?? "",
    amount: order.payoutAmount, currency: order.payoutCurrency,
    body: `Trade ${order.reference} was approved. Your wallet has been credited.`,
  }, { reference: order.reference });
  await maybeRewardReferral({
    referredId: order.userId, sourceReference: order.reference,
    qualifyingAmount: order.payoutAmount, currency: order.payoutCurrency,
  });
  await audit(staff.id, "sell_order.approve", "sell_order", orderId, { reference: order.reference });
  revalidatePath("/admin/sell-orders");
  return { ok: true };
}

export async function rejectSellOrderAction(orderId: string, reason: string): Promise<ActionResult> {
  const staff = await requireStaff(["sell_orders.approve"]);
  const text = reason.trim();
  if (text.length < 3) return { ok: false, error: "A rejection reason is required." };
  const [order] = await db.select().from(sellOrders).where(eq(sellOrders.id, orderId)).limit(1);
  if (!order) return { ok: false, error: "Order not found." };
  if (["approved", "completed", "rejected", "cancelled"].includes(order.status)) {
    return { ok: false, error: "This order is already finalized." };
  }
  await db.transaction(async (tx) => {
    await tx.update(sellOrders).set({
      status: "rejected", rejectionReason: text, reviewedBy: staff.id, reviewedAt: new Date(), updatedAt: new Date(),
    }).where(eq(sellOrders.id, orderId));
    await tx.insert(sellOrderStatusHistories).values({
      orderId, fromStatus: order.status, toStatus: "rejected", actorId: staff.id, note: text,
    });
  });
  await notifyEvent(order.userId, "sell_rejected", {
    user_name: "", transaction_reference: order.reference,
    body: `Trade ${order.reference} was rejected: ${text}`,
  }, { reference: order.reference });
  await audit(staff.id, "sell_order.reject", "sell_order", orderId, { reason: text });
  revalidatePath("/admin/sell-orders");
  return { ok: true };
}

export async function saveSellOrderNoteAction(orderId: string, note: string): Promise<ActionResult> {
  const staff = await requireStaff(["sell_orders.verify"]);
  await db.update(sellOrders).set({ adminNotes: note.slice(0, 2000), updatedAt: new Date() }).where(eq(sellOrders.id, orderId));
  await audit(staff.id, "sell_order.note", "sell_order", orderId);
  return { ok: true };
}

// ============ DEPOSITS ============
export async function confirmDepositAction(depositId: string): Promise<ActionResult> {
  const staff = await requireStaff(["deposits.reconcile"]);
  guard(staff.role, "deposits.reconcile");
  let result: { ok: true; deposit: typeof deposits.$inferSelect } | { ok: false; error: string };

  try {
    result = await db.transaction(async (tx) => {
      const [dep] = await tx.select().from(deposits).where(eq(deposits.id, depositId)).limit(1).for("update");
      if (!dep) return { ok: false, error: "Deposit not found." } as const;
      if (dep.status !== "pending") return { ok: false, error: "Deposit already processed." } as const;
      if (dep.provider !== "manual") {
        return { ok: false, error: "Online deposits are credited only after provider verification." } as const;
      }

      const { entryId } = await creditWallet(tx, {
        userId: dep.userId, currency: dep.currencyCode, amount: dep.amount,
        reference: dep.reference, type: "deposit",
        memo: `Manual deposit confirmed by staff`,
        contra: { code: `cash:manual:${dep.currencyCode}`, name: "Bank settlement", type: "asset" },
        idempotencyKey: `deposit:${dep.reference}`,
        createdBy: staff.id,
      });
      await tx.update(deposits).set({
        status: "successful", journalEntryId: entryId, reviewedBy: staff.id, reviewedAt: new Date(), updatedAt: new Date(),
      }).where(eq(deposits.id, depositId));
      return { ok: true, deposit: dep } as const;
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Confirmation failed." };
  }
  if (!result.ok) return result;
  const dep = result.deposit;
  await notifyEvent(dep.userId, "deposit_confirmed", {
    user_name: "", transaction_reference: dep.reference, amount: dep.amount, currency: dep.currencyCode,
    body: `Your deposit ${dep.reference} has been confirmed and your wallet credited.`,
  }, { reference: dep.reference });
  await audit(staff.id, "deposit.confirm", "deposit", depositId, { reference: dep.reference });
  revalidatePath("/admin/deposits");
  return { ok: true };
}

export async function rejectDepositAction(depositId: string): Promise<ActionResult> {
  const staff = await requireStaff(["deposits.reconcile"]);
  const result = await db.transaction(async (tx) => {
    const [dep] = await tx.select().from(deposits).where(eq(deposits.id, depositId)).limit(1).for("update");
    if (!dep || dep.status !== "pending") return { ok: false as const };
    await tx.update(deposits).set({
      status: "failed",
      reviewedBy: staff.id,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(deposits.id, depositId));
    return { ok: true as const };
  });
  if (!result.ok) return { ok: false, error: "Deposit not pending." };
  await audit(staff.id, "deposit.reject", "deposit", depositId);
  revalidatePath("/admin/deposits");
  return { ok: true };
}

// ============ WITHDRAWALS ============
export async function reviewWithdrawalAction(id: string, decision: "approve" | "reject", reason?: string): Promise<ActionResult> {
  const staff = await requireStaff(["withdrawals.approve"]);
  guard(staff.role, "withdrawals.approve");
  const [wd] = await db.select().from(withdrawals).where(eq(withdrawals.id, id)).limit(1);
  if (!wd) return { ok: false, error: "Withdrawal not found." };
  if (!["pending", "under_review"].includes(wd.status)) return { ok: false, error: "Withdrawal already processed." };

  if (decision === "approve") {
    await db.update(withdrawals).set({ status: "approved", reviewedBy: staff.id, updatedAt: new Date() }).where(eq(withdrawals.id, id));
    await audit(staff.id, "withdrawal.approve", "withdrawal", id, { reference: wd.reference });
  } else {
    const total = dec(wd.amount).plus(wd.feeAmount).toFixed(2);
    await db.transaction(async (tx) => {
      await releaseWithdrawalHold(tx, {
        userId: wd.userId, currency: wd.currencyCode, amount: total,
        reference: wd.reference, idempotencyKey: `withdrawal:release:${wd.reference}`, createdBy: staff.id,
      });
      await tx.update(withdrawals).set({
        status: "rejected", failureReason: reason ?? "Declined after review",
        reviewedBy: staff.id, updatedAt: new Date(),
      }).where(eq(withdrawals.id, id));
    });
    await notifyEvent(wd.userId, "withdrawal_rejected", {
      user_name: "", transaction_reference: wd.reference, amount: wd.netAmount, currency: wd.currencyCode,
      body: `Withdrawal ${wd.reference} was declined. Reserved funds have been returned to your wallet.`,
    }, { reference: wd.reference });
    await audit(staff.id, "withdrawal.reject", "withdrawal", id, { reason });
  }
  revalidatePath("/admin/withdrawals");
  return { ok: true };
}

export async function settleWithdrawalAction(id: string, providerRef?: string): Promise<ActionResult> {
  const staff = await requireStaff(["withdrawals.execute"]);
  guard(staff.role, "withdrawals.execute");
  const [wd] = await db.select().from(withdrawals).where(eq(withdrawals.id, id)).limit(1);
  if (!wd) return { ok: false, error: "Withdrawal not found." };
  if (!["approved", "processing"].includes(wd.status)) {
    return { ok: false, error: "Withdrawal must be approved before payout settlement." };
  }
  const total = dec(wd.amount).plus(wd.feeAmount).toFixed(2);
  try {
    await db.transaction(async (tx) => {
      const entryId = await settleWithdrawal(tx, {
        userId: wd.userId, currency: wd.currencyCode, amount: total,
        reference: wd.reference, idempotencyKey: `withdrawal:settle:${wd.reference}`, createdBy: staff.id,
      });
      // Booking the fee as revenue
      if (dec(wd.feeAmount).gt(0)) {
        const { postJournal } = await import("@/lib/fin");
        await postJournal(tx, {
          reference: `${wd.reference}-FEE`,
          idempotencyKey: `withdrawal:fee:${wd.reference}`,
          type: "withdrawal_fee",
          memo: "Withdrawal fee",
          createdBy: staff.id,
          lines: [
            { accountCode: `cash:payout:${wd.currencyCode}`, accountName: "Payout clearing", accountType: "asset", currencyCode: wd.currencyCode, debit: wd.feeAmount },
            { accountCode: `revenue:fees:${wd.currencyCode}`, accountName: "Fee revenue", accountType: "revenue", currencyCode: wd.currencyCode, credit: wd.feeAmount },
          ],
        });
      }
      await tx.update(withdrawals).set({
        status: "successful", providerRef: providerRef ?? null,
        settleEntryId: entryId, processedAt: new Date(), updatedAt: new Date(),
      }).where(eq(withdrawals.id, id));
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Settlement failed." };
  }
  await notifyEvent(wd.userId, "withdrawal_successful", {
    user_name: "", transaction_reference: wd.reference, amount: wd.netAmount, currency: wd.currencyCode,
    body: `Your withdrawal ${wd.reference} has been paid to your bank account.`,
  }, { reference: wd.reference });
  await audit(staff.id, "withdrawal.settle", "withdrawal", id, { reference: wd.reference });
  revalidatePath("/admin/withdrawals");
  return { ok: true };
}

// ============ USERS ============
export async function setUserStatusAction(userId: string, status: "active" | "suspended"): Promise<ActionResult> {
  const staff = await requireStaff(["users.suspend"]);
  guard(staff.role, "users.suspend");
  if (userId === staff.id) return { ok: false, error: "You cannot change your own status." };
  await db.update(users).set({ status, updatedAt: new Date() }).where(eq(users.id, userId));
  await audit(staff.id, `user.${status}`, "user", userId);
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function setUserRoleAction(userId: string, role: string): Promise<ActionResult> {
  const staff = await requireStaff();
  if (staff.role !== "super_admin") return { ok: false, error: "Only super admins can change roles." };
  const valid = ["customer", "admin", "support", "finance", "verifier", "auditor"];
  if (!valid.includes(role)) return { ok: false, error: "Invalid role." };
  await db.update(users).set({ role: role as never, updatedAt: new Date() }).where(eq(users.id, userId));
  await audit(staff.id, "user.role", "user", userId, { role });
  revalidatePath("/admin/users");
  revalidatePath("/admin/staff");
  return { ok: true };
}

// ============ CATALOG ============
export async function saveCategoryAction(formData: FormData): Promise<ActionResult> {
  const staff = await requireStaff(["giftcards.manage"]);
  const id = String(formData.get("id") ?? "") || null;
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const color = String(formData.get("color") ?? "#191916");
  const active = formData.get("active") === "on";
  if (name.length < 2) return { ok: false, error: "Name required." };
  const slug = slugify(name);
  if (id) {
    await db.update(giftCardCategories).set({ name, description, color, active }).where(eq(giftCardCategories.id, id));
  } else {
    await db.insert(giftCardCategories).values({ name, slug, description, color, active }).onConflictDoNothing();
  }
  await audit(staff.id, "category.save", "category", id ?? slug, { name });
  revalidatePath("/admin/categories");
  return { ok: true };
}

export async function saveBrandAction(formData: FormData): Promise<ActionResult> {
  const staff = await requireStaff(["giftcards.manage"]);
  const id = String(formData.get("id") ?? "") || null;
  const categoryId = String(formData.get("categoryId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const color = String(formData.get("color") ?? "#191916");
  const textColor = String(formData.get("textColor") ?? "#FFFFFF");
  const imageUrl = String(formData.get("imageUrl") ?? "").trim() || null;
  const description = String(formData.get("description") ?? "").trim();
  const buyEnabled = formData.get("buyEnabled") === "on";
  const sellEnabled = formData.get("sellEnabled") === "on";
  const active = formData.get("active") === "on";
  if (!categoryId) return { ok: false, error: "Select a category." };
  if (name.length < 2) return { ok: false, error: "Name required." };
  const isLocalImage = imageUrl?.startsWith("/brands/") && !imageUrl.includes("..");
  const isHttpsImage = (() => {
    if (!imageUrl) return false;
    try {
      return new URL(imageUrl).protocol === "https:";
    } catch {
      return false;
    }
  })();
  if (imageUrl && !isLocalImage && !isHttpsImage) {
    return { ok: false, error: "Logo image must use HTTPS or a local /brands/ path." };
  }
  if (imageUrl && imageUrl.length > 500) return { ok: false, error: "Logo image URL is too long." };
  if (id) {
    await db.update(giftCardBrands).set({ categoryId, name, color, textColor, imageUrl, description, buyEnabled, sellEnabled, active })
      .where(eq(giftCardBrands.id, id));
  } else {
    await db.insert(giftCardBrands).values({ categoryId, name, slug: slugify(name), color, textColor, imageUrl, description, buyEnabled, sellEnabled, active })
      .onConflictDoNothing();
  }
  await audit(staff.id, "brand.save", "brand", id ?? name, { name });
  revalidatePath("/admin/catalog");
  return { ok: true };
}

export async function saveBrandCountriesAction(
  brandId: string,
  entries: { countryId: number; denominations: number[]; active: boolean }[],
): Promise<ActionResult> {
  const staff = await requireStaff(["giftcards.manage"]);
  await db.delete(giftCardBrandCountries).where(eq(giftCardBrandCountries.brandId, brandId));
  for (const e of entries) {
    await db.insert(giftCardBrandCountries).values({
      brandId, countryId: e.countryId, denominations: e.denominations, active: e.active,
    }).onConflictDoNothing();
  }
  await audit(staff.id, "brand.countries", "brand", brandId);
  revalidatePath("/admin/brands");
  return { ok: true };
}

// ============ RATES ============
export async function saveRateAction(formData: FormData): Promise<ActionResult> {
  const staff = await requireStaff(["rates.manage"]);
  const id = String(formData.get("id") ?? "") || null;
  const brandId = String(formData.get("brandId") ?? "");
  const countryId = Number(formData.get("countryId") ?? 0);
  const format = String(formData.get("format") ?? "") as "physical" | "ecode";
  const currencyCode = String(formData.get("currencyCode") ?? "");
  const minAmount = money(String(formData.get("minAmount") ?? "0"));
  const maxAmount = money(String(formData.get("maxAmount") ?? "0"));
  const sellRate = String(formData.get("sellRate") ?? "");
  const buyRate = String(formData.get("buyRate") ?? "");
  const flatFee = money(String(formData.get("flatFee") ?? "0"));
  const active = formData.get("active") === "on";
  const reason = String(formData.get("reason") ?? "").trim();

  if (!brandId || !countryId || !["physical", "ecode"].includes(format)) return { ok: false, error: "Complete all fields." };
  if (!dec(sellRate).gt(0) || dec(sellRate).gt(1.5)) return { ok: false, error: "Sell rate must be between 0 and 1.5." };
  if (!dec(buyRate).gte(0.5) || dec(buyRate).gt(2)) return { ok: false, error: "Buy rate must be between 0.5 and 2." };
  if (!dec(maxAmount).gt(minAmount)) return { ok: false, error: "Max amount must exceed min amount." };

  if (id) {
    const [prev] = await db.select().from(giftCardRates).where(eq(giftCardRates.id, id)).limit(1);
    if (!prev) return { ok: false, error: "Rate not found." };
    await db.transaction(async (tx) => {
      await tx.update(giftCardRates).set({
        brandId, countryId, format, currencyCode, minAmount, maxAmount, sellRate, buyRate, flatFee, active, updatedAt: new Date(),
      }).where(eq(giftCardRates.id, id));
      await tx.insert(giftCardRateHistories).values({
        rateId: id, brandId, countryId, format,
        prevSellRate: prev.sellRate, newSellRate: sellRate,
        prevBuyRate: prev.buyRate, newBuyRate: buyRate,
        changedBy: staff.id, reason: reason || "Rate updated",
      });
    });
  } else {
    await db.transaction(async (tx) => {
      const [r] = await tx.insert(giftCardRates).values({
        brandId, countryId, format, currencyCode, minAmount, maxAmount, sellRate, buyRate, flatFee, active,
        createdBy: staff.id,
      }).returning({ id: giftCardRates.id });
      await tx.insert(giftCardRateHistories).values({
        rateId: r.id, brandId, countryId, format,
        prevSellRate: null, newSellRate: sellRate,
        prevBuyRate: null, newBuyRate: buyRate,
        changedBy: staff.id, reason: reason || "Rate created",
      });
    });
  }
  await audit(staff.id, "rate.save", "rate", id ?? `${brandId}-${countryId}-${format}`, { sellRate, buyRate });
  revalidatePath("/admin/rates");
  revalidatePath("/rates");
  return { ok: true };
}

export async function toggleRateAction(id: string): Promise<ActionResult> {
  const staff = await requireStaff(["rates.manage"]);
  const [r] = await db.select().from(giftCardRates).where(eq(giftCardRates.id, id)).limit(1);
  if (!r) return { ok: false, error: "Not found." };
  await db.update(giftCardRates).set({ active: !r.active, updatedAt: new Date() }).where(eq(giftCardRates.id, id));
  await audit(staff.id, r.active ? "rate.pause" : "rate.activate", "rate", id);
  revalidatePath("/admin/rates");
  return { ok: true };
}

// ============ INVENTORY ============
export async function addInventoryAction(formData: FormData): Promise<ActionResult> {
  const staff = await requireStaff(["inventory.manage"]);
  guard(staff.role, "inventory.manage");
  const brandId = String(formData.get("brandId") ?? "");
  const countryId = Number(formData.get("countryId") ?? 0);
  const denomination = money(String(formData.get("denomination") ?? "0"));
  const currencyCode = String(formData.get("currencyCode") ?? "");
  const codesRaw = String(formData.get("codes") ?? "");
  const lines = codesRaw.split("\n").map((l) => l.trim()).filter(Boolean);
  if (!brandId || !countryId || !dec(denomination).gt(0) || !currencyCode) {
    return { ok: false, error: "Complete all fields." };
  }
  if (!lines.length) return { ok: false, error: "Enter at least one gift card code." };
  if (lines.length > 100) return { ok: false, error: "Maximum 100 codes at once." };
  for (const line of lines) {
    const [code, pin] = line.split(",").map((s) => s.trim());
    if (!code) continue;
    await db.insert(giftCardInventory).values({
      brandId, countryId, denomination, currencyCode,
      codeEncrypted: encrypt(code),
      pinEncrypted: pin ? encrypt(pin) : null,
      source: "manual",
    });
  }
  await audit(staff.id, "inventory.add", "inventory", brandId, { count: lines.length, denomination });
  revalidatePath("/admin/inventory");
  return { ok: true };
}

export async function toggleInventoryItemAction(id: string): Promise<ActionResult> {
  const staff = await requireStaff(["inventory.manage"]);
  const [item] = await db.select().from(giftCardInventory).where(eq(giftCardInventory.id, id)).limit(1);
  if (!item || item.status === "sold") return { ok: false, error: "Cannot modify a sold card." };
  await db.update(giftCardInventory)
    .set({ status: item.status === "disabled" ? "available" : "disabled" })
    .where(eq(giftCardInventory.id, id));
  await audit(staff.id, "inventory.toggle", "inventory", id);
  revalidatePath("/admin/inventory");
  return { ok: true };
}

// ============ BUY ORDERS ============
export async function cancelBuyOrderAction(orderId: string): Promise<ActionResult> {
  const staff = await requireStaff(["buy_orders.manage"]);
  const [order] = await db.select().from(buyOrders).where(eq(buyOrders.id, orderId)).limit(1);
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status !== "pending") return { ok: false, error: "Only unpaid orders can be cancelled." };
  await db.update(buyOrders).set({ status: "cancelled", updatedAt: new Date() }).where(eq(buyOrders.id, orderId));
  await audit(staff.id, "buy_order.cancel", "buy_order", orderId);
  revalidatePath("/admin/buy-orders");
  return { ok: true };
}

export async function refundBuyOrderAction(orderId: string): Promise<ActionResult> {
  const staff = await requireStaff(["buy_orders.manage"]);
  const [order] = await db.select().from(buyOrders).where(eq(buyOrders.id, orderId)).limit(1);
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status !== "fulfilled") return { ok: false, error: "Only fulfilled orders can be refunded." };
  try {
    await db.transaction(async (tx) => {
      await creditWallet(tx, {
        userId: order.userId, currency: order.currencyCode, amount: order.totalAmount,
        reference: `${order.reference}-RFD`, type: "refund",
        memo: `Refund for order ${order.reference}`,
        contra: { code: `revenue:cards:${order.currencyCode}`, name: "Gift card sales", type: "revenue" },
        idempotencyKey: `refund:${order.reference}`,
        createdBy: staff.id,
      });
      const items = await tx.select().from(buyOrderItems).where(eq(buyOrderItems.orderId, order.id));
      for (const it of items) {
        if (it.inventoryId) {
          await tx.update(giftCardInventory).set({ status: "disabled", orderId: null }).where(eq(giftCardInventory.id, it.inventoryId));
        }
      }
      await tx.update(buyOrders).set({ status: "refunded", updatedAt: new Date() }).where(eq(buyOrders.id, order.id));
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Refund failed." };
  }
  await audit(staff.id, "buy_order.refund", "buy_order", orderId, { reference: order.reference });
  revalidatePath("/admin/buy-orders");
  return { ok: true };
}

// ============ CONTENT ============
export async function savePageAction(formData: FormData): Promise<ActionResult> {
  const staff = await requireStaff(["content.manage"]);
  const slug = String(formData.get("slug") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "");
  const status = String(formData.get("status") ?? "published") as "draft" | "published";
  if (!slug || title.length < 3) return { ok: false, error: "Title and slug required." };
  await db.insert(websitePages).values({ slug, title, body, status, updatedBy: staff.id })
    .onConflictDoUpdate({ target: websitePages.slug, set: { title, body, status, updatedBy: staff.id, updatedAt: new Date() } });
  await audit(staff.id, "page.save", "page", slug);
  revalidatePath("/admin/content/pages");
  revalidatePath(`/legal/${slug}`);
  return { ok: true };
}

export async function saveFaqAction(formData: FormData): Promise<ActionResult> {
  const staff = await requireStaff(["content.manage"]);
  const id = String(formData.get("id") ?? "") || null;
  const question = String(formData.get("question") ?? "").trim();
  const answer = String(formData.get("answer") ?? "").trim();
  const category = String(formData.get("category") ?? "General").trim();
  const active = formData.get("active") === "on";
  if (question.length < 5 || answer.length < 5) return { ok: false, error: "Question and answer required." };
  if (id) {
    await db.update(faqs).set({ question, answer, category, active }).where(eq(faqs.id, id));
  } else {
    await db.insert(faqs).values({ question, answer, category, active });
  }
  revalidatePath("/admin/content/faqs");
  revalidatePath("/faqs");
  return { ok: true };
}

export async function deleteFaqAction(id: string): Promise<ActionResult> {
  await requireStaff(["content.manage"]);
  await db.delete(faqs).where(eq(faqs.id, id));
  revalidatePath("/admin/content/faqs");
  return { ok: true };
}

export async function saveTestimonialAction(id: string, patch: { approved?: boolean; featured?: boolean }): Promise<ActionResult> {
  await requireStaff(["content.manage"]);
  await db.update(testimonials).set(patch).where(eq(testimonials.id, id));
  revalidatePath("/admin/content/testimonials");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteTestimonialAction(id: string): Promise<ActionResult> {
  await requireStaff(["content.manage"]);
  await db.delete(testimonials).where(eq(testimonials.id, id));
  revalidatePath("/admin/content/testimonials");
  return { ok: true };
}

export async function saveBlogPostAction(formData: FormData): Promise<ActionResult> {
  const staff = await requireStaff(["content.manage"]);
  const id = String(formData.get("id") ?? "") || null;
  const title = String(formData.get("title") ?? "").trim();
  const excerpt = String(formData.get("excerpt") ?? "").trim();
  const body = String(formData.get("body") ?? "");
  const coverImageUrl = String(formData.get("coverImageUrl") ?? "").trim();
  if (!coverImageUrl) return { ok: false, error: "Cover image URL required." };
  const published = formData.get("published") === "on";
  if (title.length < 3) return { ok: false, error: "Title required." };
  const slug = slugify(title);
  if (id) {
    await db.update(blogPosts).set({ title, excerpt, body, coverImageUrl, published, publishedAt: published ? new Date() : null }).where(eq(blogPosts.id, id));
  } else {
    await db.insert(blogPosts).values({ slug, title, excerpt, body, coverImageUrl, published, publishedAt: published ? new Date() : null }).onConflictDoNothing();
  }
  revalidatePath("/admin/content/blog");
  revalidatePath("/blog");
  return { ok: true };
}

// ============ SETTINGS ============
export async function saveSettingsAction(entries: { key: string; value: string; group: string }[]): Promise<ActionResult> {
  const staff = await requireStaff();
  if (!["super_admin", "admin"].includes(staff.role)) return { ok: false, error: "Insufficient permission." };
  // Never persist provider secrets to the database — those belong in env vars.
  const forbidden = /secret|api_key|private/i;
  for (const e of entries) {
    if (forbidden.test(e.key)) continue;
    await setSetting(e.key, e.value, e.group);
  }
  await audit(staff.id, "settings.save", "settings", null, { keys: entries.map((e) => e.key) });
  revalidatePath("/admin/settings");
  return { ok: true };
}

// ============ FX REFRESH (Exchange Rate API) ============
export async function refreshFxAction(): Promise<ActionResult> {
  const staff = await requireStaff();
  if (!["super_admin", "admin", "finance"].includes(staff.role)) return { ok: false, error: "Insufficient permission." };
  return refreshFxRates();
}

export async function refreshFxRates(): Promise<ActionResult> {
  try {
    const targets = (await db.select({ code: currencies.code }).from(currencies).where(eq(currencies.active, true)))
      .map((c) => c.code).filter((c) => c !== "USD");
    if (!targets.length) return { ok: false, error: "No active currencies." };
    const apiKey = process.env.EXCHANGE_RATE_API_KEY?.trim();
    const url = apiKey
      ? `https://v6.exchangerate-api.com/v6/${encodeURIComponent(apiKey)}/latest/USD`
      : "https://open.er-api.com/v6/latest/USD";
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`Exchange Rate API ${res.status}`);
    const json = await res.json() as {
      result?: string;
      base_code?: string;
      rates?: Record<string, number>;
      conversion_rates?: Record<string, number>;
    };
    const rates = json.conversion_rates ?? json.rates;
    if (json.result !== "success" || json.base_code !== "USD" || !rates) {
      throw new Error("Exchange Rate API returned an invalid response.");
    }
    let updated = 0;
    const missing: string[] = [];
    for (const code of targets) {
      const rate = rates[code];
      if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
        missing.push(code);
        continue;
      }
      await db.insert(exchangeRates).values({
        baseCurrency: "USD",
        targetCurrency: code,
        rate: String(rate),
        source: apiKey ? "exchangerate-api" : "exchangerate-api-open",
      }).onConflictDoUpdate({
        target: [exchangeRates.baseCurrency, exchangeRates.targetCurrency],
        set: {
          rate: String(rate),
          source: apiKey ? "exchangerate-api" : "exchangerate-api-open",
          retrievedAt: new Date(),
        },
      });
      updated += 1;
    }
    if (!updated) return { ok: false, error: "Exchange Rate API returned no rates for active currencies." };
    if (missing.length) {
      return { ok: false, error: `Rates updated for ${updated} currencies; missing: ${missing.join(", ")}.` };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "FX refresh failed." };
  }
}

// ============ SUPPORT (staff) ============
export async function staffReplyTicketAction(ticketId: string, body: string, isInternal: boolean, newStatus?: string): Promise<ActionResult> {
  const staff = await requireStaff(["support.manage"]);
  const text = body.trim().slice(0, 4000);
  if (!isInternal && text.length < 2) return { ok: false, error: "Enter a reply." };
  const { supportTickets, supportTicketMessages } = await import("@/db/schema");
  const [ticket] = await db.select().from(supportTickets).where(eq(supportTickets.id, ticketId)).limit(1);
  if (!ticket) return { ok: false, error: "Ticket not found." };
  await db.transaction(async (tx) => {
    if (text) {
      await tx.insert(supportTicketMessages).values({
        ticketId, authorId: staff.id, isStaff: true, isInternal, body: text,
      });
    }
    if (newStatus) {
      await tx.update(supportTickets).set({
        status: newStatus as never, assignedTo: staff.id, updatedAt: new Date(),
      }).where(eq(supportTickets.id, ticketId));
    } else if (!isInternal) {
      await tx.update(supportTickets).set({ status: "waiting_user", assignedTo: staff.id, updatedAt: new Date() })
        .where(eq(supportTickets.id, ticketId));
    }
  });
  if (!isInternal && text) {
    await notify(ticket.userId, "support_reply", `Reply on ticket ${ticket.reference}`, text.slice(0, 200));
  }
  await audit(staff.id, "ticket.reply", "support_ticket", ticketId, { isInternal });
  revalidatePath(`/admin/support/${ticketId}`);
  return { ok: true };
}
