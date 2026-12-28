import { cookies, headers } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { eq, and, isNull, gt } from "drizzle-orm";
import { db } from "@/db";
import { users, userSessions, userSecurityEvents, countries } from "@/db/schema";
import { randomToken, sha256 } from "@/lib/core";

export type SessionUser = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: (typeof users.$inferSelect)["role"];
  status: "active" | "suspended";
  countryId: number | null;
  preferredCurrency: string;
  emailVerifiedAt: Date | null;
};

const SESSION_COOKIE = "cn_session";
const SESSION_DAYS = 14;

// ---------- Passwords ----------
export async function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, 12);
}
export async function verifyPassword(pw: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pw, hash);
}

// ---------- Permissions (least privilege per staff role) ----------
const ROLE_PERMISSIONS: Record<string, string[]> = {
  customer: [],
  super_admin: ["*"],
  admin: [
    "users.view", "users.update", "users.suspend",
    "giftcards.view", "giftcards.manage",
    "rates.view", "rates.manage",
    "sell_orders.view", "sell_orders.verify", "sell_orders.approve",
    "buy_orders.view", "buy_orders.manage",
    "inventory.manage", "support.manage", "content.manage",
    "audit.view", "reports.view",
  ],
  verifier: ["sell_orders.view", "sell_orders.verify", "sell_orders.approve", "giftcards.view"],
  finance: [
    "deposits.view", "deposits.reconcile", "withdrawals.view",
    "withdrawals.approve", "withdrawals.execute", "finance.reports", "reports.view", "users.view",
  ],
  support: ["support.manage", "users.view"],
  auditor: ["audit.view", "reports.view", "finance.reports"],
};

export function permissionsForRole(role: string): string[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function hasPerm(role: string, perm: string): boolean {
  const perms = ROLE_PERMISSIONS[role] ?? [];
  return perms.includes("*") || perms.includes(perm);
}

export const STAFF_ROLES = ["super_admin", "admin", "support", "finance", "verifier", "auditor"] as const;

export function isStaffRole(role: string): boolean {
  return (STAFF_ROLES as readonly string[]).includes(role);
}

// ---------- Sessions ----------
export async function createSession(userId: string): Promise<void> {
  const token = randomToken(32);
  const hdrs = await headers();
  const ua = hdrs.get("user-agent") ?? null;
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? hdrs.get("x-real-ip") ?? null;
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);

  await db.insert(userSessions).values({
    userId,
    tokenHash: sha256(token),
    userAgent: ua,
    ip,
    expiresAt,
  });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const [row] = await db
    .select({ user: users, session: userSessions })
    .from(userSessions)
    .innerJoin(users, eq(users.id, userSessions.userId))
    .where(
      and(
        eq(userSessions.tokenHash, sha256(token)),
        isNull(userSessions.revokedAt),
        gt(userSessions.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!row) return null;
  if (row.user.status !== "active") return null;

  // touch last used (best effort)
  db.update(userSessions)
    .set({ lastUsedAt: new Date() })
    .where(eq(userSessions.id, row.session.id))
    .catch(() => {});

  const u = row.user;
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    status: u.status,
    countryId: u.countryId,
    preferredCurrency: u.preferredCurrency,
    emailVerifiedAt: u.emailVerifiedAt,
  };
});

export async function requireUser(next?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return user;
}

export async function requireStaff(perms?: string[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || !isStaffRole(user.role)) redirect("/admin/login");
  if (perms) {
    for (const p of perms) {
      if (!hasPerm(user.role, p)) redirect("/admin");
    }
  }
  return user;
}

export async function destroyCurrentSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.update(userSessions).set({ revokedAt: new Date() }).where(eq(userSessions.tokenHash, sha256(token)));
  }
  jar.delete(SESSION_COOKIE);
}

export async function destroyAllSessions(userId: string): Promise<void> {
  await db.update(userSessions).set({ revokedAt: new Date() }).where(
    and(eq(userSessions.userId, userId), isNull(userSessions.revokedAt)),
  );
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function recordSecurityEvent(
  userId: string | null,
  type: string,
  metadata?: Record<string, unknown>,
): Promise<void> {
  try {
    const hdrs = await headers();
    await db.insert(userSecurityEvents).values({
      userId,
      type,
      ip: hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: hdrs.get("user-agent") ?? null,
      metadata: metadata ?? null,
    });
  } catch {
    /* non-critical */
  }
}

export async function getUserCountry(user: SessionUser) {
  if (!user.countryId) return null;
  const [c] = await db.select().from(countries).where(eq(countries.id, user.countryId)).limit(1);
  return c ?? null;
}
