import { and, desc, eq, sql } from "drizzle-orm";
import { BadgeCheck, Clock3, Coins, Gift, Link2, Sparkles, Users, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/db";
import { referralCodes, referrals, referralRewards, users } from "@/db/schema";
import { PageHeader, Card, EmptyState } from "@/components/ui";
import { formatDateTime, formatMoney } from "@/lib/core";
import { CopyButton } from "@/components/copy-button";
import { getSetting } from "@/lib/quotes";

export const dynamic = "force-dynamic";
export const metadata = { title: "Referrals" };

export default async function ReferralsPage() {
  const user = await requireUser("/dashboard/referrals");
  const [
    [code],
    myReferrals,
    rewards,
    [referralCounts],
    rewardTotals,
    minimum,
    flatReward,
    rewardPercent,
    rewardCap,
    baseCurrencySetting,
  ] = await Promise.all([
    db.select().from(referralCodes).where(eq(referralCodes.userId, user.id)).limit(1),
    db.select({
      r: referrals,
      name: users.fullName,
    }).from(referrals)
      .innerJoin(users, eq(users.id, referrals.referredId))
      .where(eq(referrals.referrerId, user.id))
      .orderBy(desc(referrals.createdAt)).limit(50),
    db.select().from(referralRewards)
      .where(eq(referralRewards.referrerId, user.id))
      .orderBy(desc(referralRewards.createdAt)).limit(50),
    db.select({
      invited: sql<number>`COUNT(*)::int`,
      rewarded: sql<number>`COUNT(*) FILTER (WHERE ${referrals.status} = 'rewarded')::int`,
    }).from(referrals).where(eq(referrals.referrerId, user.id)),
    db.select({
      currency: referralRewards.currencyCode,
      total: sql<string>`COALESCE(SUM(${referralRewards.amount}), 0)::text`,
    }).from(referralRewards).where(and(
      eq(referralRewards.referrerId, user.id),
      eq(referralRewards.status, "credited"),
    )).groupBy(referralRewards.currencyCode),
    getSetting("referral_min_qualifying", "5000"),
    getSetting("referral_reward_flat", "500"),
    getSetting("referral_reward_percent", "1"),
    getSetting("referral_reward_cap", "5000"),
    getSetting("default_currency", "NGN"),
  ]);

  const codeValue = code?.code ?? "";
  const referralLink = codeValue ? `/register?ref=${encodeURIComponent(codeValue)}` : "";
  const invitedCount = referralCounts?.invited ?? 0;
  const rewardedCount = referralCounts?.rewarded ?? 0;
  const pendingCount = invitedCount - rewardedCount;
  const baseCurrency = baseCurrencySetting.trim().toUpperCase();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Referral programme"
        description="Invite friends and earn a wallet reward when they complete their first qualifying trade."
      />

      <section className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <Card className="relative overflow-hidden border-ink bg-ink text-cream">
          <div className="grain absolute inset-0 opacity-25" />
          <div className="relative">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/15 text-primary">
              <Gift className="size-5" />
            </div>
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-primary">Share the CardNova experience</p>
            <h2 className="mt-2 max-w-lg font-display text-2xl font-semibold sm:text-3xl">
              Invite friends. Get rewarded.
            </h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-cream/65">
              Your friend signs up with your code. Once their first qualifying buy or approved sale is complete,
              your reward is credited to your wallet.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div className="min-w-0">
                <p className="mb-2 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-cream/50">Your referral code</p>
                <div className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-cream/10 bg-cream/[0.06] px-4">
                  <code className="truncate font-mono text-xl font-bold tracking-[0.16em] text-cream">
                    {codeValue || "Not available"}
                  </code>
                  {codeValue && <CopyButton text={codeValue} label="Copy code" />}
                </div>
              </div>
              {referralLink && (
                <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-cream/10 bg-cream/[0.06] px-4 py-3 sm:min-h-14 sm:min-w-52">
                  <div className="min-w-0">
                    <p className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-cream/45">Invite link</p>
                    <p className="truncate text-sm font-medium text-cream/85">{referralLink}</p>
                  </div>
                  <CopyButton text={referralLink} label="Copy" small />
                </div>
              )}
            </div>
          </div>
        </Card>

        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-ink">
              <Sparkles className="size-4 text-primary" />
              <h2 className="text-sm font-bold">Your referral activity</h2>
            </div>
            <div className="mt-5 grid grid-cols-3 divide-x divide-line">
              <div className="pr-2">
                <Users className="size-4 text-primary" />
                <p className="mt-3 font-display text-2xl font-semibold tabular text-ink">{invitedCount}</p>
                <p className="mt-1 text-[0.68rem] font-semibold uppercase tracking-wide text-ink-muted">Invited</p>
              </div>
              <div className="px-3">
                <BadgeCheck className="size-4 text-success" />
                <p className="mt-3 font-display text-2xl font-semibold tabular text-ink">{rewardedCount}</p>
                <p className="mt-1 text-[0.68rem] font-semibold uppercase tracking-wide text-ink-muted">Rewarded</p>
              </div>
              <div className="pl-3">
                <Clock3 className="size-4 text-ink-muted" />
                <p className="mt-3 font-display text-2xl font-semibold tabular text-ink">{pendingCount}</p>
                <p className="mt-1 text-[0.68rem] font-semibold uppercase tracking-wide text-ink-muted">In progress</p>
              </div>
            </div>
          </div>
          <div className="mt-6 border-t border-line pt-4">
            <p className="mb-2 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-ink-muted">Rewards credited</p>
            {rewardTotals.length === 0 ? (
              <p className="font-display text-2xl font-semibold tabular text-ink">{formatMoney("0", user.preferredCurrency)}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {rewardTotals.map((total) => (
                  <span key={total.currency} className="rounded-lg bg-success-soft px-3 py-2 text-sm font-semibold tabular text-success">
                    {formatMoney(total.total, total.currency)}
                  </span>
                ))}
              </div>
            )}
          </div>
        </Card>
      </section>

      <section className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <div className="flex items-center gap-2">
            <Link2 className="size-4 text-primary" />
            <h2 className="font-display text-lg font-semibold text-ink">How it works</h2>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {[
              { step: "01", title: "Share your code", description: "Send your invite link to a friend." },
              { step: "02", title: "They join CardNova", description: "They register using your referral code." },
              { step: "03", title: "You get rewarded", description: "Their first qualifying buy or approved sale triggers your reward." },
            ].map((item) => (
              <div key={item.step} className="rounded-xl bg-surface px-4 py-4">
                <span className="font-mono text-xs font-bold text-primary">{item.step}</span>
                <h3 className="mt-3 text-sm font-semibold text-ink">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.description}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="bg-primary/[0.06]">
          <div className="flex items-center gap-2">
            <Coins className="size-4 text-primary" />
            <h2 className="font-display text-lg font-semibold text-ink">Reward details</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            A trade qualifies at {formatMoney(minimum, baseCurrency)} or more, measured in the site currency.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line/70 bg-surface/80 p-3">
              <p className="text-[0.65rem] font-bold uppercase tracking-wide text-ink-muted">Reward formula</p>
              <p className="mt-1 text-sm font-semibold text-ink">Greater of flat or {rewardPercent}%</p>
            </div>
            <div className="rounded-xl border border-line/70 bg-surface/80 p-3">
              <p className="text-[0.65rem] font-bold uppercase tracking-wide text-ink-muted">Reward cap</p>
              <p className="mt-1 text-sm font-semibold tabular text-ink">{formatMoney(rewardCap, baseCurrency)}</p>
            </div>
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
            <Wallet className="mt-0.5 size-3.5 shrink-0 text-primary" />
            Flat reward: {formatMoney(flatReward, baseCurrency)}. The final reward is converted to your preferred wallet currency.
          </p>
        </Card>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">People you invited</h2>
              <p className="mt-1 text-xs text-ink-muted">Most recent referrals</p>
            </div>
            <span className="rounded-lg bg-surface px-3 py-1.5 text-xs font-semibold tabular text-ink-muted">{invitedCount} total</span>
          </div>
          {myReferrals.length === 0 ? (
            <div className="mt-4"><EmptyState title="No referrals yet" description="Share your code to invite your first friend." /></div>
          ) : (
            <div className="mt-4 divide-y divide-line/70">
              {myReferrals.map(({ r, name }) => (
                <div key={r.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{name.split(" ")[0]} {name.split(" ")[1]?.[0] ? `${name.split(" ")[1][0]}.` : ""}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">Joined {formatDateTime(r.createdAt)}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[0.68rem] font-semibold ${
                    r.status === "rewarded" ? "bg-success-soft text-success" : "bg-surface text-ink-muted"
                  }`}>
                    {r.status === "rewarded" ? "Rewarded" : "Awaiting trade"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">Reward history</h2>
              <p className="mt-1 text-xs text-ink-muted">Your latest referral credits</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-xl bg-success-soft text-success">
              <Wallet className="size-4" />
            </div>
          </div>
          {rewards.length === 0 ? (
            <div className="mt-4"><EmptyState title="No rewards yet" description="Your credits will appear here after a referral qualifies." /></div>
          ) : (
            <div className="mt-4 divide-y divide-line/70">
              {rewards.map((reward) => (
                <div key={reward.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-success-soft text-success">
                      <Coins className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold tabular text-success">
                        {reward.status === "credited" ? "+" : ""}{formatMoney(reward.amount, reward.currencyCode)}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">{formatDateTime(reward.createdAt)}</p>
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[0.68rem] font-semibold capitalize ${
                    reward.status === "credited" ? "bg-success-soft text-success" : "bg-surface text-ink-muted"
                  }`}>
                    {reward.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}
