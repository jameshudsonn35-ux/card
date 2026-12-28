import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications, notificationPreferences, emailTemplates, emailDeliveryLogs, users, auditLogs } from "@/db/schema";
import { renderTemplate, renderHtmlTemplate, formatMoney } from "@/lib/core";

// ---------- In-app notifications ----------
export async function notify(
  userId: string,
  type: string,
  title: string,
  body: string,
  metadata?: Record<string, unknown>,
) {
  try {
    const [pref] = await db.select().from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId)).limit(1);
    if (pref && !pref.inApp) return;
    await db.insert(notifications).values({ userId, type, title, body, metadata: metadata ?? null });
  } catch (e) {
    console.error("notify failed", e);
  }
}

// ---------- Email via Resend ----------
function layoutHtml(content: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>CardNova account message</title>
</head>
<body style="margin:0;padding:0;background:#F7F3E9;font-family:Arial,Helvetica,sans-serif;color:#191916;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">CardNova account notification</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background:#F7F3E9;">
    <tr>
      <td align="center" style="padding:28px 12px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-collapse:collapse;">
          <tr>
            <td style="background:#191916;border-radius:20px 20px 0 0;padding:22px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="width:38px;height:38px;background:#FF5833;border-radius:11px;text-align:center;vertical-align:middle;font-size:20px;font-weight:bold;color:#FFFFFF;">C</td>
                        <td style="padding-left:10px;font-size:21px;font-weight:bold;letter-spacing:-0.02em;color:#F7F3E9;">CardNova</td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle" style="font-size:10px;font-weight:bold;letter-spacing:1.6px;color:#F7F3E9;opacity:0.65;">SECURE ACCOUNT MESSAGE</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="height:4px;background:#FF5833;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="background:#FBF9F4;border-left:1px solid #E6DFD2;border-right:1px solid #E6DFD2;padding:32px 28px 30px;color:#191916;font-size:14px;line-height:1.65;">
              ${content}
            </td>
          </tr>
          <tr>
            <td style="background:#191916;border-radius:0 0 20px 20px;padding:24px 28px;color:#F7F3E9;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-size:12px;line-height:1.6;color:#F7F3E9;opacity:0.72;">
                    <strong style="color:#F7F3E9;">CardNova</strong><br>
                    Buy and sell gift cards with secure, verified delivery.
                  </td>
                  <td align="right" valign="top" style="font-size:12px;line-height:1.8;">
                    <a href="https://cardnova.app/support" style="color:#FF5833;text-decoration:none;font-weight:bold;">Support</a><br>
                    <a href="https://cardnova.app/login" style="color:#F7F3E9;text-decoration:none;opacity:0.72;">Sign in</a>
                  </td>
                </tr>
              </table>
              <div style="height:1px;background:#F7F3E9;opacity:0.12;margin:18px 0 14px;"></div>
              <p style="margin:0;font-size:10px;line-height:1.6;color:#F7F3E9;opacity:0.55;">
                If you did not request this message, you can safely ignore it. Never share codes or passwords with anyone.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendTemplateEmail(
  userId: string | null,
  toEmail: string,
  slug: string,
  vars: Record<string, string>,
): Promise<void> {
  const [tpl] = await db.select().from(emailTemplates).where(eq(emailTemplates.slug, slug)).limit(1);
  const subject = renderTemplate(tpl?.subject ?? slug, vars);
  const body = renderHtmlTemplate(tpl?.htmlBody ?? `<p>{{message}}</p>`, vars);
  const html = layoutHtml(body);

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "CardNova <no-reply@cardnova.app>";

  if (!apiKey || tpl?.enabled === false) {
    await db.insert(emailDeliveryLogs).values({
      userId, toEmail, subject, templateSlug: slug,
      status: "skipped", error: apiKey ? "Template disabled" : "RESEND_API_KEY not configured",
    }).catch(() => {});
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: toEmail, subject, html }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    await db.insert(emailDeliveryLogs).values({ userId, toEmail, subject, templateSlug: slug, status: "sent" });
  } catch (e) {
    await db.insert(emailDeliveryLogs).values({
      userId, toEmail, subject, templateSlug: slug, status: "failed",
      error: e instanceof Error ? e.message : String(e),
    }).catch(() => {});
  }
}

/** Notify + email helper for common financial/trade events. */
export async function notifyEvent(
  userId: string,
  event: string,
  vars: Record<string, string>,
  meta?: Record<string, unknown>,
) {
  const titles: Record<string, string> = {
    sell_submitted: "Gift card submitted",
    sell_approved: "Trade approved — wallet credited",
    sell_rejected: "Trade rejected",
    sell_info_requested: "Additional information required",
    buy_completed: "Gift card delivered",
    deposit_confirmed: "Deposit confirmed",
    withdrawal_submitted: "Withdrawal request received",
    withdrawal_successful: "Withdrawal completed",
    withdrawal_rejected: "Withdrawal declined",
    referral_reward: "Referral reward earned",
    support_reply: "New reply on your ticket",
    security: "Security alert",
  };
  const title = titles[event] ?? event;
  const amountLine = vars.amount && vars.currency ? `${formatMoney(vars.amount, vars.currency)}` : "";
  const body = vars.body ?? `${vars.gift_card_name ?? ""} ${amountLine} ${vars.status ?? ""}`.trim();
  await notify(userId, event, title, body, meta);

  const [u] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
  if (!u?.email) return;

  const prefEvents: Record<string, string> = {
    sell_submitted: "tradeEmails", sell_approved: "tradeEmails", sell_rejected: "tradeEmails",
    sell_info_requested: "tradeEmails", buy_completed: "tradeEmails",
    deposit_confirmed: "depositEmails",
    withdrawal_submitted: "withdrawalEmails", withdrawal_successful: "withdrawalEmails", withdrawal_rejected: "withdrawalEmails",
    referral_reward: "referralEmails", security: "securityEmails",
  };
  const prefKey = prefEvents[event];
  if (prefKey) {
    const [pref] = await db.select().from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId)).limit(1);
    if (pref && prefKey !== "securityEmails" && !(pref as Record<string, unknown>)[prefKey]) return;
  }
  await sendTemplateEmail(userId, u.email, event, {
    user_name: vars.user_name ?? "there",
    amount: amountLine,
    message: body,
    ...vars,
  });
}

// ---------- Audit ----------
export async function audit(
  actorId: string | null,
  action: string,
  entity: string,
  entityId?: string | null,
  metadata?: Record<string, unknown>,
) {
  try {
    await db.insert(auditLogs).values({
      actorId, action, entity, entityId: entityId ?? null, metadata: metadata ?? null,
    });
  } catch (e) {
    console.error("audit failed", e);
  }
}
