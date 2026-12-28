import { desc, eq } from "drizzle-orm";
import { requireUser, getUserCountry } from "@/lib/auth";
import { db } from "@/db";
import {
  users, countries, currencies, notificationPreferences, userSecurityEvents, userSessions,
} from "@/db/schema";
import {
  updateProfileAction, updateNotificationPrefsAction, getActiveSessions,
} from "@/actions/account";
import { changePasswordAction } from "@/actions/auth";
import { PageHeader, Card } from "@/components/ui";
import { ActionForm, Field, SubmitButton, ActionButton } from "@/components/forms";
import { Flag } from "@/components/brand";
import { formatDateTime } from "@/lib/core";
import { and, isNull } from "drizzle-orm";
import { BadgeCheck, MonitorSmartphone, ShieldCheck } from "lucide-react";
import { CurrencySwitcher } from "@/components/currency-switcher";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile & Settings" };

export default async function ProfilePage() {
  const user = await requireUser("/dashboard/profile");
  const [country] = user.countryId
    ? await db.select().from(countries).where(eq(countries.id, user.countryId)).limit(1)
    : [null];
  const [ccys, prefRows, sessions, events, fullUser] = await Promise.all([
    db.select().from(currencies).where(eq(currencies.active, true)),
    db.select().from(notificationPreferences).where(eq(notificationPreferences.userId, user.id)),
    getActiveSessions(),
    db.select().from(userSecurityEvents).where(eq(userSecurityEvents.userId, user.id)).orderBy(desc(userSecurityEvents.createdAt)).limit(12),
    db.select({ phone: users.phone }).from(users).where(eq(users.id, user.id)).limit(1),
  ]);
  const pref = prefRows[0];

  const toggles = [
    ["tradeEmails", "Gift card trades", "Status updates for buys and sells"],
    ["depositEmails", "Deposits", "Deposit confirmations"],
    ["withdrawalEmails", "Withdrawals", "Withdrawal status updates"],
    ["referralEmails", "Referrals", "Reward credits and referral activity"],
    ["marketingEmails", "Promotions", "Occasional product news (optional)"],
    ["inApp", "In-app notifications", "Bell notifications in your dashboard"],
  ] as const;

  return (
    <div className="space-y-6">
      <PageHeader title="Profile & settings" description="Manage your account, security and preferences." />

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Personal info */}
        <Card>
          <h2 className="font-display text-lg font-semibold text-ink">Personal information</h2>
          <ActionForm action={updateProfileAction} successMessage="Profile updated." className="mt-5 space-y-4">
            <Field label="Full name" required>
              <input name="fullName" defaultValue={user.fullName} className="input-field" required minLength={2} />
            </Field>
            <Field label="Email">
              <input value={user.email ?? ""} className="input-field" disabled />
            </Field>
            <Field label="Phone">
              <input name="phone" defaultValue={fullUser[0]?.phone ?? ""} className="input-field" placeholder="+234…" />
            </Field>
            <Field label="Country">
              <div className="input-field flex items-center gap-2.5 bg-cream text-ink-muted">
                {country && <Flag iso2={country.iso2} size="sm" />}
                {country?.name ?? "—"}
                <span className="ml-auto text-xs">Contact support to change</span>
              </div>
            </Field>
            <SubmitButton className="btn btn-primary">Save changes</SubmitButton>
          </ActionForm>
        </Card>

        <div className="space-y-5">
          {/* Verification */}
          <Card>
            <h2 className="font-display text-lg font-semibold text-ink">Verification</h2>
            <div className="mt-4 space-y-3">
              {[
                { label: "Email address", verified: !!user.emailVerifiedAt },
                { label: "Phone number", verified: false },
                { label: "Identity (KYC)", verified: false, hint: "Not required yet" },
              ].map((v) => (
                <div key={v.label} className="flex items-center justify-between rounded-xl border border-line px-4 py-3">
                  <span className="text-sm font-medium text-ink">{v.label}</span>
                  {v.verified ? (
                    <span className="chip bg-success-soft text-success"><BadgeCheck className="size-3.5" /> Verified</span>
                  ) : (
                    <span className="chip bg-cream-deep text-ink-muted">{v.hint ?? "Pending"}</span>
                  )}
                </div>
              ))}
            </div>
          </Card>

          {/* Currency */}
          <Card>
            <h2 className="font-display text-lg font-semibold text-ink">Display currency</h2>
            <p className="mt-1 text-sm text-ink-muted">Used for wallet display and quote estimates.</p>
            <div className="mt-4">
              <CurrencySwitcher current={user.preferredCurrency} currencies={ccys.map((c) => ({ code: c.code, name: c.name, symbol: c.symbol }))} />
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Security */}
        <Card>
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-ink"><ShieldCheck className="size-5" /> Change password</h2>
          <ActionForm action={changePasswordAction} successMessage="Password changed." className="mt-5 space-y-4">
            <Field label="Current password" required>
              <input type="password" name="currentPassword" className="input-field" required />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="New password" required>
                <input type="password" name="password" className="input-field" required minLength={8} />
              </Field>
              <Field label="Confirm new password" required>
                <input type="password" name="confirmPassword" className="input-field" required minLength={8} />
              </Field>
            </div>
            <SubmitButton className="btn btn-primary">Update password</SubmitButton>
          </ActionForm>
        </Card>

        {/* Notification prefs */}
        <Card>
          <h2 className="font-display text-lg font-semibold text-ink">Notification preferences</h2>
          <ActionForm action={updateNotificationPrefsAction} successMessage="Preferences saved." className="mt-5 space-y-3">
            {toggles.map(([key, label, hint]) => (
              <label key={key} className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line px-4 py-3">
                <span>
                  <span className="block text-sm font-medium text-ink">{label}</span>
                  <span className="text-xs text-ink-muted">{hint}</span>
                </span>
                <input type="checkbox" name={key} defaultChecked={pref?.[key] ?? true} className="size-4.5 accent-[#191916]" />
              </label>
            ))}
            <p className="text-xs text-ink-muted">Security alerts are always delivered for your protection.</p>
            <SubmitButton className="btn btn-primary">Save preferences</SubmitButton>
          </ActionForm>
        </Card>
      </div>

      {/* Sessions & login history */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-ink"><MonitorSmartphone className="size-5" /> Active sessions</h2>
          <div className="mt-4 space-y-3">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{s.userAgent?.slice(0, 60) ?? "Unknown device"}</p>
                  <p className="text-xs text-ink-muted">{s.ip ?? "—"} · active {formatDateTime(s.lastUsedAt)}</p>
                </div>
                <ActionButton action={async () => {
                  "use server";
                  const { revokeSessionAction } = await import("@/actions/account");
                  return revokeSessionAction(s.id);
                }} className="btn btn-ghost px-3 py-1.5 text-xs text-danger" confirm="Sign out this device?">Revoke</ActionButton>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="font-display text-lg font-semibold text-ink">Recent security activity</h2>
          <div className="mt-4 space-y-2.5">
            {events.length === 0 && <p className="text-sm text-ink-muted">No events yet.</p>}
            {events.map((e) => (
              <div key={e.id} className="flex items-center justify-between text-sm">
                <span className="font-medium capitalize text-ink">{e.type.replace(/_/g, " ")}</span>
                <span className="text-xs text-ink-muted">{e.ip ?? ""} · {formatDateTime(e.createdAt)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
