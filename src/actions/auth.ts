"use server";

import { eq, and, desc, gt, lt, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { headers } from "next/headers";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { db } from "@/db";
import {
  users, countries, referralCodes, referrals, referralRewards, notificationPreferences,
  userVerifications, userSessions, userSecurityEvents,
} from "@/db/schema";
import {
  hashPassword, verifyPassword, createSession, destroyCurrentSession,
  destroyAllSessions, recordSecurityEvent, requireUser, isStaffRole, getSessionUser,
} from "@/lib/auth";
import { dec, generateOtp, makeReferralCode, sha256 } from "@/lib/core";
import { notify, sendTemplateEmail } from "@/lib/notify";
import { fxConvertRate, getSetting } from "@/lib/quotes";
import { calculateReferralRewardAmount } from "@/lib/referrals";

export type ActionResult = {
  ok: boolean;
  error?: string;
  retryAfterSeconds?: number;
  expiresAt?: string;
};

const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const OTP_MINUTES = 10;
const RESET_COOLDOWN_SECONDS = 60;
const RESET_REQUEST_MAX_PER_EMAIL = 5;
const RESET_REQUEST_MAX_PER_IP = 20;
const RESET_FAILURE_WINDOW_MINUTES = 15;
const RESET_FAILURE_MAX = 5;

async function getRequestContext() {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
  return {
    ip: forwarded || hdrs.get("x-real-ip") || hdrs.get("cf-connecting-ip") || null,
    userAgent: hdrs.get("user-agent") ?? null,
  };
}

async function countSecurityEvents(
  type: string,
  since: Date,
  emailHash?: string,
  ip?: string | null,
) {
  const conditions = [eq(userSecurityEvents.type, type), gt(userSecurityEvents.createdAt, since)];
  if (emailHash) {
    conditions.push(sql<boolean>`(${userSecurityEvents.metadata}->>'emailHash') = ${emailHash}`);
  }
  if (ip) conditions.push(eq(userSecurityEvents.ip, ip));
  const [row] = await db.select({ count: sql<number>`count(*)::int` })
    .from(userSecurityEvents)
    .where(and(...conditions));
  return row?.count ?? 0;
}

async function issueOtp(userId: string | null, target: string, purpose: string): Promise<string> {
  const code = generateOtp();
  await db.transaction(async (tx) => {
    await tx.update(userVerifications).set({ consumedAt: new Date() })
      .where(and(
        eq(userVerifications.target, target),
        eq(userVerifications.purpose, purpose),
        isNull(userVerifications.consumedAt),
      ));
    await tx.insert(userVerifications).values({
      userId, target, purpose,
      codeHash: sha256(code),
      expiresAt: new Date(Date.now() + OTP_MINUTES * 60 * 1000),
    });
  });
  return code;
}

async function consumeOtp(target: string, purpose: string, code: string): Promise<boolean> {
  const [row] = await db.select().from(userVerifications)
    .where(and(eq(userVerifications.target, target), eq(userVerifications.purpose, purpose)))
    .orderBy(desc(userVerifications.createdAt)).limit(1);
  if (!row || row.consumedAt || row.expiresAt < new Date()) return false;
  if (row.attempts >= 5) return false;
  if (row.codeHash !== sha256(code)) {
    await db.update(userVerifications)
      .set({ attempts: sql`${userVerifications.attempts} + 1` })
      .where(and(
        eq(userVerifications.id, row.id),
        isNull(userVerifications.consumedAt),
        gt(userVerifications.expiresAt, new Date()),
        lt(userVerifications.attempts, 5),
      ));
    return false;
  }
  const consumed = await db.update(userVerifications).set({ consumedAt: new Date() })
    .where(and(
      eq(userVerifications.id, row.id),
      isNull(userVerifications.consumedAt),
      gt(userVerifications.expiresAt, new Date()),
      lt(userVerifications.attempts, 5),
      eq(userVerifications.codeHash, sha256(code)),
    ))
    .returning({ id: userVerifications.id });
  return consumed.length === 1;
}

async function checkOtp(
  target: string,
  purpose: string,
  code: string,
): Promise<{ ok: boolean; expiresAt?: Date }> {
  const [row] = await db.select().from(userVerifications)
    .where(and(eq(userVerifications.target, target), eq(userVerifications.purpose, purpose)))
    .orderBy(desc(userVerifications.createdAt)).limit(1);
  if (!row || row.consumedAt || row.expiresAt < new Date() || row.attempts >= 5) {
    return { ok: false };
  }
  if (row.codeHash !== sha256(code)) {
    await db.update(userVerifications)
      .set({ attempts: sql`${userVerifications.attempts} + 1` })
      .where(and(
        eq(userVerifications.id, row.id),
        isNull(userVerifications.consumedAt),
        gt(userVerifications.expiresAt, new Date()),
        lt(userVerifications.attempts, 5),
      ));
    return { ok: false };
  }
  return { ok: true, expiresAt: row.expiresAt };
}

// ---------- Registration ----------
export async function registerAction(formData: FormData): Promise<ActionResult> {
  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phoneRaw = String(formData.get("phone") ?? "").trim();
  const countryId = Number(formData.get("countryId") ?? 0);
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  const referralInput = String(formData.get("referralCode") ?? "").trim().toUpperCase();

  if (fullName.length < 2) return { ok: false, error: "Please enter your full name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Please enter a valid email address." };
  if (!countryId) return { ok: false, error: "Please select your country." };
  if (password.length < 8) return { ok: false, error: "Password must be at least 8 characters." };
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) return { ok: false, error: "Password must include letters and numbers." };
  if (password !== confirm) return { ok: false, error: "Passwords do not match." };

  const [country] = await db.select().from(countries).where(eq(countries.id, countryId)).limit(1);
  if (!country) return { ok: false, error: "Unsupported country." };

  let phone: string | null = null;
  if (phoneRaw) {
    const parsed = parsePhoneNumberFromString(phoneRaw, country.iso2 as never);
    if (!parsed || !parsed.isValid()) return { ok: false, error: "Enter a valid phone number for your country." };
    phone = parsed.number;
  }

  const [existingEmail] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existingEmail) return { ok: false, error: "An account with this email already exists." };
  if (phone) {
    const [existingPhone] = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1);
    if (existingPhone) return { ok: false, error: "An account with this phone number already exists." };
  }

  // Resolve referral
  let referrerId: string | null = null;
  let refCodeUsed: string | null = null;
  if (referralInput) {
    if (!/^[A-Z0-9]{1,16}$/.test(referralInput)) {
      return { ok: false, error: "Enter a valid referral code, or leave the field blank." };
    }
    const [rc] = await db.select().from(referralCodes).where(eq(referralCodes.code, referralInput)).limit(1);
    if (!rc) return { ok: false, error: "Referral code not found. Check it or leave the field blank." };
    referrerId = rc.userId;
    refCodeUsed = rc.code;
  }

  const passwordHash = await hashPassword(password);
  let userId = "";
  try {
    await db.transaction(async (tx) => {
      const [u] = await tx.insert(users).values({
        fullName, email, phone, passwordHash, countryId,
        preferredCurrency: country.defaultCurrency,
        referredById: referrerId,
      }).returning({ id: users.id });
      userId = u.id;
      await tx.insert(referralCodes).values({ userId: u.id, code: makeReferralCode(fullName) });
      await tx.insert(notificationPreferences).values({ userId: u.id });
      if (referrerId && refCodeUsed) {
        await tx.insert(referrals).values({ referrerId, referredId: u.id, code: refCodeUsed });
      }
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Could not create your account. Please try again." };
  }

  const code = await issueOtp(userId, email, "verify_email");
  await sendTemplateEmail(userId, email, "welcome", {
    user_name: fullName.split(" ")[0] ?? "there",
    otp_code: code,
    message: `Welcome to CardNova. Your verification code is ${code}.`,
  });
  await recordSecurityEvent(userId, "register", { method: "email" });
  await createSession(userId);
  redirect("/verify-account");
}

// ---------- Login ----------
async function doLogin(identifier: string, password: string, staffOnly: boolean): Promise<ActionResult & { userId?: string }> {
  const email = identifier.trim().toLowerCase();
  if (!email || !password) return { ok: false, error: "Enter your email and password." };

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user) return { ok: false, error: "Invalid email or password." };
  if (user.status === "suspended") return { ok: false, error: "This account has been suspended. Contact support." };
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return { ok: false, error: `Account temporarily locked. Try again after ${user.lockedUntil.toLocaleTimeString()}.` };
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    const attempts = user.failedLoginAttempts + 1;
    await db.update(users).set({
      failedLoginAttempts: attempts,
      lockedUntil: attempts >= MAX_LOGIN_ATTEMPTS ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : null,
    }).where(eq(users.id, user.id));
    await recordSecurityEvent(user.id, "login_failed", { attempts });
    return { ok: false, error: attempts >= MAX_LOGIN_ATTEMPTS ? "Too many attempts. Account locked for 15 minutes." : "Invalid email or password." };
  }

  if (staffOnly && !isStaffRole(user.role)) {
    return { ok: false, error: "Staff credentials required. Use your staff account." };
  }
  if (!staffOnly && isStaffRole(user.role)) {
    return { ok: false, error: "Staff must sign in through the staff portal." };
  }

  await db.update(users).set({ failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await recordSecurityEvent(user.id, "login_success");
  await createSession(user.id);
  return { ok: true, userId: user.id };
}

export async function loginAction(formData: FormData): Promise<ActionResult> {
  const next = String(formData.get("next") ?? "");
  const res = await doLogin(String(formData.get("email") ?? ""), String(formData.get("password") ?? ""), false);
  if (!res.ok) return res;
  redirect(next.startsWith("/") ? next : "/dashboard");
}

export async function staffLoginAction(formData: FormData): Promise<ActionResult> {
  const res = await doLogin(String(formData.get("email") ?? ""), String(formData.get("password") ?? ""), true);
  if (!res.ok) return res;
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  await destroyCurrentSession();
  redirect("/");
}

export async function logoutAllAction(): Promise<void> {
  const user = await requireUser();
  await destroyAllSessions(user.id);
  await recordSecurityEvent(user.id, "logout_all");
  redirect("/login");
}

// ---------- Email verification ----------
export async function verifyEmailAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const code = String(formData.get("code") ?? "").trim();
  if (!user.email) return { ok: false, error: "No email on account." };
  const ok = await consumeOtp(user.email, "verify_email", code);
  if (!ok) return { ok: false, error: "Invalid or expired code. Request a new one." };
  await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, user.id));
  await notify(user.id, "account_verified", "Email verified", "Your email address has been verified successfully.");
  redirect("/dashboard?verified=1");
}

export async function resendVerificationAction(): Promise<ActionResult> {
  const user = await requireUser();
  if (!user.email) return { ok: false, error: "No email on account." };
  if (user.emailVerifiedAt) return { ok: false, error: "Email already verified." };
  const code = await issueOtp(user.id, user.email, "verify_email");
  await sendTemplateEmail(user.id, user.email, "welcome", {
    user_name: user.fullName.split(" ")[0] ?? "there",
    otp_code: code,
    message: `Your CardNova verification code is ${code}. It expires in ${OTP_MINUTES} minutes.`,
  });
  return { ok: true };
}

// ---------- Password reset ----------
export async function requestPasswordResetAction(formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email || email.length > 190 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }

  const [user] = await db.select({ id: users.id, fullName: users.fullName })
    .from(users).where(eq(users.email, email)).limit(1);
  if (!user) return { ok: false, error: "No account found with this email address." };

  const { ip, userAgent } = await getRequestContext();
  const emailHash = sha256(email);
  const now = new Date();
  await db.insert(userSecurityEvents).values({
    userId: null,
    type: "password_reset_request",
    ip,
    userAgent,
    metadata: { emailHash },
  });

  const [emailCooldown, emailHour, ipHour, failureLock] = await Promise.all([
    countSecurityEvents("password_reset_request", new Date(now.getTime() - RESET_COOLDOWN_SECONDS * 1000), emailHash),
    countSecurityEvents("password_reset_request", new Date(now.getTime() - 60 * 60 * 1000), emailHash),
    ip ? countSecurityEvents("password_reset_request", new Date(now.getTime() - 60 * 60 * 1000), undefined, ip) : 0,
    countSecurityEvents("password_reset_failed", new Date(now.getTime() - RESET_FAILURE_WINDOW_MINUTES * 60 * 1000), emailHash),
  ]);
  const blocked = emailCooldown > 1 ||
    emailHour > RESET_REQUEST_MAX_PER_EMAIL ||
    ipHour > RESET_REQUEST_MAX_PER_IP ||
    failureLock >= RESET_FAILURE_MAX;

  if (blocked) {
    return {
      ok: false,
      error: "Please wait before requesting another reset code.",
      retryAfterSeconds: RESET_COOLDOWN_SECONDS,
    };
  }

  after(async () => {
    const code = await issueOtp(user.id, email, "password_reset");
    await sendTemplateEmail(user.id, email, "password_reset", {
      user_name: user.fullName.split(" ")[0] ?? "there",
      otp_code: code,
      message: `Your password reset code is ${code}. It expires in ${OTP_MINUTES} minutes. If you did not request this, ignore this email.`,
    });
  });
  return {
    ok: true,
    retryAfterSeconds: RESET_COOLDOWN_SECONDS,
    expiresAt: new Date(Date.now() + OTP_MINUTES * 60 * 1000).toISOString(),
  };
}

export async function verifyPasswordResetCodeAction(formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const code = String(formData.get("code") ?? "").trim();
  if (!email || email.length > 190 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (!/^\d{6}$/.test(code)) return { ok: false, error: "Enter the 6-digit code from your email." };
  const result = await checkOtp(email, "password_reset", code);
  if (!result.ok || !result.expiresAt) {
    return { ok: false, error: "Invalid or expired reset code." };
  }
  return { ok: true, expiresAt: result.expiresAt.toISOString() };
}

export async function resetPasswordAction(formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const code = String(formData.get("code") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  if (!email || email.length > 190 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (password.length < 8 || password.length > 128 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return { ok: false, error: "Password must be 8+ characters with letters and numbers." };
  }
  if (password !== confirm) return { ok: false, error: "Passwords do not match." };
  if (!/^\d{6}$/.test(code)) return { ok: false, error: "Invalid or expired reset code." };

  const passwordHash = await hashPassword(password);
  const { ip, userAgent } = await getRequestContext();
  const emailHash = sha256(email);
  const result = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(userVerifications)
      .where(and(eq(userVerifications.target, email), eq(userVerifications.purpose, "password_reset")))
      .orderBy(desc(userVerifications.createdAt)).limit(1);
    if (!row || row.consumedAt || row.expiresAt < new Date() || row.attempts >= 5) {
      return { ok: false, error: "Invalid or expired reset code." } as const;
    }

    const [user] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (!user || row.userId !== user.id) {
      return { ok: false, error: "Invalid or expired reset code." } as const;
    }

    if (row.codeHash !== sha256(code)) {
      await tx.update(userVerifications)
        .set({ attempts: sql`${userVerifications.attempts} + 1` })
        .where(and(
          eq(userVerifications.id, row.id),
          isNull(userVerifications.consumedAt),
          gt(userVerifications.expiresAt, new Date()),
          lt(userVerifications.attempts, 5),
        ));
      await tx.insert(userSecurityEvents).values({
        userId: user.id,
        type: "password_reset_failed",
        ip,
        userAgent,
        metadata: { emailHash, reason: "invalid_code" },
      });
      return { ok: false, error: "Invalid or expired reset code." } as const;
    }

    const consumed = await tx.update(userVerifications).set({ consumedAt: new Date() })
      .where(and(
        eq(userVerifications.id, row.id),
        isNull(userVerifications.consumedAt),
        gt(userVerifications.expiresAt, new Date()),
        lt(userVerifications.attempts, 5),
        eq(userVerifications.codeHash, sha256(code)),
      ))
      .returning({ id: userVerifications.id });
    if (consumed.length !== 1) {
      return { ok: false, error: "Invalid or expired reset code." } as const;
    }

    await tx.update(users).set({ passwordHash, failedLoginAttempts: 0, lockedUntil: null })
      .where(eq(users.id, user.id));
    await tx.update(userSessions).set({ revokedAt: new Date() })
      .where(and(eq(userSessions.userId, user.id), isNull(userSessions.revokedAt)));
    await tx.insert(userSecurityEvents).values({
      userId: user.id,
      type: "password_reset",
      ip,
      userAgent,
      metadata: { method: "otp" },
    });
    return { ok: true } as const;
  });
  if (!result.ok) return result;
  redirect("/login?reset=1");
}

// ---------- Change password (signed in) ----------
export async function changePasswordAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const current = String(formData.get("currentPassword") ?? "");
  const next = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  const [row] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, user.id)).limit(1);
  if (!row || !(await verifyPassword(current, row.passwordHash))) return { ok: false, error: "Current password is incorrect." };
  if (next.length < 8 || !/[a-zA-Z]/.test(next) || !/[0-9]/.test(next)) return { ok: false, error: "Password must be 8+ characters with letters and numbers." };
  if (next !== confirm) return { ok: false, error: "Passwords do not match." };
  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, user.id));
  await recordSecurityEvent(user.id, "password_change");
  await notify(user.id, "security", "Password changed", "Your account password was changed. If this wasn't you, contact support immediately.");
  return { ok: true };
}

// ---------- Referral reward processing (called after qualifying trade) ----------
export async function maybeRewardReferral(params: {
  referredId: string;
  sourceReference: string;
  qualifyingAmount: string; // in user currency
  currency: string;
}): Promise<void> {
  const [pendingReferral] = await db.select({
    id: referrals.id,
    referrerId: referrals.referrerId,
  }).from(referrals).where(and(
    eq(referrals.referredId, params.referredId),
    eq(referrals.status, "registered"),
  )).limit(1);
  if (!pendingReferral || pendingReferral.referrerId === params.referredId) return;

  const [minimum, flatReward, rewardPercent, rewardCap, defaultCurrency] = await Promise.all([
    getSetting("referral_min_qualifying", "5000"),
    getSetting("referral_reward_flat", "500"),
    getSetting("referral_reward_percent", "1"),
    getSetting("referral_reward_cap", "5000"),
    getSetting("default_currency", "NGN"),
  ]);
  const baseCurrency = defaultCurrency.trim().toUpperCase();
  const tradeCurrency = params.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(baseCurrency) || !/^[A-Z]{3}$/.test(tradeCurrency)) {
    throw new Error("Referral reward currency configuration is invalid.");
  }
  const qualifyingRate = await fxConvertRate(tradeCurrency, baseCurrency);
  if (!qualifyingRate) {
    throw new Error(`Missing exchange rate for referral qualification in ${baseCurrency}.`);
  }
  const qualifyingAmount = dec(params.qualifyingAmount).mul(qualifyingRate);
  if (!qualifyingAmount.gt(0)) return;
  const minimumAmount = dec(minimum);
  if (!Number.isFinite(minimumAmount.toNumber()) || minimumAmount.isNegative()) {
    throw new Error("Referral qualifying minimum is invalid.");
  }
  if (qualifyingAmount.lt(minimumAmount)) return;
  const rewardInBaseCurrency = calculateReferralRewardAmount(
    qualifyingAmount.toString(),
    flatReward,
    rewardPercent,
    rewardCap,
  );
  const { creditWallet } = await import("@/lib/fin");
  const creditedReward = await db.transaction(async (tx) => {
    const locked = await tx.execute(sql`
      SELECT r.id, r.referrer_id, u.preferred_currency
      FROM referrals r
      JOIN users u ON u.id = r.referrer_id
      WHERE r.referred_id = ${params.referredId} AND r.status = 'registered'
      FOR UPDATE OF r
    `);
    const ref = locked.rows[0] as {
      id: string;
      referrer_id: string;
      preferred_currency: string;
    } | undefined;
    if (!ref || ref.referrer_id === params.referredId) return null;

    const rewardCurrency = ref.preferred_currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(rewardCurrency)) {
      throw new Error("Referrer wallet currency is invalid.");
    }
    const rewardRate = await fxConvertRate(baseCurrency, rewardCurrency);
    if (!rewardRate) {
      throw new Error(`Missing exchange rate for referral reward in ${rewardCurrency}.`);
    }
    const rewardAmount = dec(rewardInBaseCurrency).mul(rewardRate).toDecimalPlaces(2).toFixed(2);
    if (!dec(rewardAmount).gt(0)) throw new Error("Converted referral reward is not positive.");

    await creditWallet(tx, {
      userId: ref.referrer_id,
      currency: rewardCurrency,
      amount: rewardAmount,
      reference: params.sourceReference,
      type: "referral_reward",
      memo: `Referral reward for ${params.sourceReference}`,
      contra: { code: `referral:expense:${rewardCurrency}`, name: "Referral rewards", type: "expense" },
      idempotencyKey: `referral:${params.sourceReference}`,
    });

    await tx.insert(referralRewards).values({
      referralId: ref.id,
      referrerId: ref.referrer_id,
      sourceReference: params.sourceReference,
      amount: rewardAmount,
      currencyCode: rewardCurrency,
    });
    await tx.update(referrals).set({ status: "rewarded", rewardedAt: new Date() })
      .where(and(eq(referrals.id, ref.id), eq(referrals.status, "registered")));

    return { referrerId: ref.referrer_id, amount: rewardAmount, currency: rewardCurrency };
  });

  if (creditedReward) {
    await notify(
      creditedReward.referrerId,
      "referral_reward",
      "Referral reward earned",
      `You earned ${creditedReward.amount} ${creditedReward.currency} from your referral.`,
    );
  }
}
