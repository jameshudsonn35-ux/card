import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { siteSettings, emailTemplates, paymentWebhookEvents, emailDeliveryLogs } from "@/db/schema";
import { PageHeader, Card } from "@/components/ui";
import { SettingsForm } from "@/components/admin-forms";
import { formatDateTime } from "@/lib/core";
import { asc, desc } from "drizzle-orm";
import { ShieldCheck } from "lucide-react";
import { getPaymentSettingsFormDefaults } from "@/lib/payment-provider-config";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsAdminPage() {
  const staff = await requireStaff();
  if (!["super_admin", "admin"].includes(staff.role)) {
    return <PageHeader title="Settings" description="You need administrator access to manage settings." />;
  }
  const [rows, templates, webhooks, emails] = await Promise.all([
    db.select().from(siteSettings).orderBy(asc(siteSettings.group), asc(siteSettings.key)),
    db.select().from(emailTemplates).orderBy(asc(emailTemplates.slug)),
    db.select().from(paymentWebhookEvents).orderBy(desc(paymentWebhookEvents.createdAt)).limit(10),
    db.select().from(emailDeliveryLogs).orderBy(desc(emailDeliveryLogs.createdAt)).limit(8),
  ]);

  const groups: Record<string, { key: string; value: string }[]> = {};
  for (const r of rows) {
    if (r.key === "payment_provider_active") continue;
    (groups[r.group] ??= []).push({ key: r.key, value: r.value });
  }
  const payments = groups.payments ??= [];
  const legacyProvider = rows.find((row) => row.key === "payment_provider_active")?.value ?? "manual";
  const globalMin = rows.find((row) => row.key === "min_deposit")?.value ?? "1000";
  const globalMax = rows.find((row) => row.key === "max_deposit")?.value ?? "5000000";
  const presentPaymentKeys = new Set(payments.map((row) => row.key));
  for (const row of getPaymentSettingsFormDefaults(legacyProvider, globalMin, globalMax)) {
    if (!presentPaymentKeys.has(row.key)) payments.push({ key: row.key, value: row.value });
  }

  return (
    <div className="space-y-5">
      <PageHeader title="System settings" description="Central configuration. Provider secrets live in environment variables — never in the database." />
      <div className="rounded-2xl border border-line bg-ink px-5 py-4 text-sm text-cream">
        <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-4 text-cream-dark" /> Secret management</p>
        <p className="mt-1 text-cream/60">
          API keys (Resend, Paystack, SMS providers, Cloudflare) are read from <code className="font-mono text-cream-dark">.env</code> at runtime.
          The settings below never store secrets.
        </p>
      </div>
      <Card>
        <h2 className="font-display text-lg font-semibold text-ink">Payment provider setup</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-muted">
          Activate providers and set their deposit limits and accepted currencies below. A provider is shown to customers only when it is active, configured with server-side environment keys, and has an available exchange rate.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          Set checkout and webhook URLs from <code className="font-mono">APP_URL</code>. Webhooks:
          <span className="ml-1 font-mono">/api/webhooks/nowpayments</span>,
          <span className="ml-1 font-mono">/api/webhooks/flutterwave</span>, and
          <span className="ml-1 font-mono">/api/webhooks/monnify</span>.
        </p>
      </Card>
      <Card>
        <SettingsForm groups={groups} />
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="font-display text-lg font-semibold text-ink">Email templates</h2>
          <div className="mt-4 space-y-2">
            {templates.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-xl border border-line px-4 py-2.5 text-sm">
                <div>
                  <p className="font-semibold text-ink">{t.name}</p>
                  <p className="text-xs text-ink-muted">{t.slug} · {t.subject}</p>
                </div>
                <span className={`chip ${t.enabled ? "bg-success-soft text-success" : "bg-cream-deep text-ink-muted"}`}>{t.enabled ? "Enabled" : "Off"}</span>
              </div>
            ))}
          </div>
        </Card>
        <div className="space-y-5">
          <Card>
            <h2 className="font-display text-lg font-semibold text-ink">Recent webhook events</h2>
            <div className="mt-3 space-y-2">
              {webhooks.length === 0 && <p className="text-sm text-ink-muted">No webhook events received.</p>}
              {webhooks.map((w) => (
                <div key={w.id} className="flex items-center justify-between text-sm">
                  <span className="font-medium text-ink">{w.provider} · {w.eventType}</span>
                  <span className={`chip ${w.signatureOk ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>
                    {w.signatureOk ? "verified" : "rejected"}
                  </span>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <h2 className="font-display text-lg font-semibold text-ink">Email delivery log</h2>
            <div className="mt-3 space-y-2">
              {emails.length === 0 && <p className="text-sm text-ink-muted">No emails logged yet.</p>}
              {emails.map((e) => (
                <div key={e.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{e.toEmail}</p>
                    <p className="truncate text-xs text-ink-muted">{e.subject} · {formatDateTime(e.createdAt)}</p>
                  </div>
                  <span className={`chip ${e.status === "sent" ? "bg-success-soft text-success" : e.status === "failed" ? "bg-danger-soft text-danger" : "bg-cream-deep text-ink-muted"}`}>{e.status}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
