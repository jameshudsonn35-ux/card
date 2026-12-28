"use server";

import { eq, and, desc, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { db } from "@/db";
import {
  users, countries, notificationPreferences, notifications,
  supportTickets, supportTicketMessages, userSessions,
} from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { makeReference, sha256 } from "@/lib/core";
import { notify, notifyEvent } from "@/lib/notify";
import type { ActionResult } from "@/actions/auth";

// ---------- Profile ----------
export async function updateProfileAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/dashboard/profile");
  const fullName = String(formData.get("fullName") ?? "").trim();
  const phoneRaw = String(formData.get("phone") ?? "").trim();
  if (fullName.length < 2) return { ok: false, error: "Enter your full name." };

  let phone: string | null = null;
  if (phoneRaw) {
    const [country] = user.countryId
      ? await db.select().from(countries).where(eq(countries.id, user.countryId)).limit(1)
      : [null];
    const parsed = parsePhoneNumberFromString(phoneRaw, (country?.iso2 ?? "NG") as never);
    if (!parsed || !parsed.isValid()) return { ok: false, error: "Enter a valid phone number." };
    phone = parsed.number;
    const [dup] = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1);
    if (dup && dup.id !== user.id) return { ok: false, error: "This phone number is used by another account." };
  }

  await db.update(users).set({
    fullName,
    phone,
    phoneVerifiedAt: phone && phone !== user.phone ? null : undefined,
    updatedAt: new Date(),
  }).where(eq(users.id, user.id));
  revalidatePath("/dashboard/profile");
  return { ok: true };
}

export async function updateCurrencyAction(code: string): Promise<ActionResult> {
  const user = await requireUser();
  if (!/^[A-Z]{3}$/.test(code)) return { ok: false, error: "Invalid currency." };
  await db.update(users).set({ preferredCurrency: code, updatedAt: new Date() }).where(eq(users.id, user.id));
  revalidatePath("/dashboard");
  return { ok: true };
}

// ---------- Notification preferences ----------
export async function updateNotificationPrefsAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/dashboard/profile");
  const bool = (k: string) => formData.get(k) === "on";
  await db.insert(notificationPreferences).values({
    userId: user.id,
    tradeEmails: bool("tradeEmails"), depositEmails: bool("depositEmails"),
    withdrawalEmails: bool("withdrawalEmails"), referralEmails: bool("referralEmails"),
    securityEmails: true, marketingEmails: bool("marketingEmails"),
    inApp: bool("inApp"), sms: bool("sms"),
  }).onConflictDoUpdate({
    target: notificationPreferences.userId,
    set: {
      tradeEmails: bool("tradeEmails"), depositEmails: bool("depositEmails"),
      withdrawalEmails: bool("withdrawalEmails"), referralEmails: bool("referralEmails"),
      marketingEmails: bool("marketingEmails"), inApp: bool("inApp"), sms: bool("sms"),
    },
  });
  revalidatePath("/dashboard/profile");
  return { ok: true };
}

// ---------- Notifications ----------
export async function markNotificationReadAction(id: string): Promise<void> {
  const user = await requireUser();
  await db.update(notifications).set({ readAt: new Date() })
    .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)));
  revalidatePath("/dashboard/notifications");
  revalidatePath("/dashboard");
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const user = await requireUser();
  await db.update(notifications).set({ readAt: new Date() })
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  revalidatePath("/dashboard/notifications");
  revalidatePath("/dashboard");
}

// ---------- Support tickets ----------
const TICKET_CATEGORIES = ["card_selling", "card_buying", "wallet", "deposit", "withdrawal", "account_security", "referral", "other"];

export async function createTicketAction(formData: FormData): Promise<ActionResult & { reference?: string }> {
  const user = await requireUser("/dashboard/support");
  const category = String(formData.get("category") ?? "");
  const subject = String(formData.get("subject") ?? "").trim().slice(0, 180);
  const body = String(formData.get("body") ?? "").trim().slice(0, 4000);
  const relatedReference = String(formData.get("relatedReference") ?? "").trim().slice(0, 40) || null;

  if (!TICKET_CATEGORIES.includes(category)) return { ok: false, error: "Select a valid category." };
  if (subject.length < 5) return { ok: false, error: "Subject must be at least 5 characters." };
  if (body.length < 10) return { ok: false, error: "Describe your issue in a bit more detail." };

  const reference = makeReference("TKT");
  await db.transaction(async (tx) => {
    const [ticket] = await tx.insert(supportTickets).values({
      reference, userId: user.id, category, subject, relatedReference,
    }).returning({ id: supportTickets.id });
    await tx.insert(supportTicketMessages).values({
      ticketId: ticket.id, authorId: user.id, isStaff: false, body,
    });
  });
  revalidatePath("/dashboard/support");
  return { ok: true, reference };
}

export async function replyTicketAction(ticketReference: string, body: string): Promise<ActionResult> {
  const user = await requireUser("/dashboard/support");
  const text = body.trim().slice(0, 4000);
  if (text.length < 2) return { ok: false, error: "Enter a message." };
  const [ticket] = await db.select().from(supportTickets).where(eq(supportTickets.reference, ticketReference)).limit(1);
  if (!ticket || ticket.userId !== user.id) return { ok: false, error: "Ticket not found." };
  if (ticket.status === "closed") return { ok: false, error: "This ticket is closed." };

  await db.transaction(async (tx) => {
    await tx.insert(supportTicketMessages).values({ ticketId: ticket.id, authorId: user.id, isStaff: false, body: text });
    await tx.update(supportTickets).set({ status: "open", updatedAt: new Date() }).where(eq(supportTickets.id, ticket.id));
  });
  revalidatePath(`/dashboard/support/${ticketReference}`);
  return { ok: true };
}

// ---------- Sessions / security ----------
export async function revokeSessionAction(sessionId: string): Promise<ActionResult> {
  const user = await requireUser("/dashboard/profile");
  await db.update(userSessions).set({ revokedAt: new Date() })
    .where(and(eq(userSessions.id, sessionId), eq(userSessions.userId, user.id)));
  revalidatePath("/dashboard/profile");
  return { ok: true };
}

export async function getActiveSessions() {
  const user = await requireUser("/dashboard/profile");
  return db.select({
    id: userSessions.id, userAgent: userSessions.userAgent, ip: userSessions.ip,
    lastUsedAt: userSessions.lastUsedAt, createdAt: userSessions.createdAt,
  }).from(userSessions)
    .where(and(eq(userSessions.userId, user.id), isNull(userSessions.revokedAt)))
    .orderBy(desc(userSessions.lastUsedAt));
}

export { notifyEvent };
