import crypto from "crypto";
import Decimal from "decimal.js-light";

export { Decimal };
export type Num = string | number | Decimal;

const APP_SECRET = process.env.APP_SECRET || "cardnova-dev-secret-change-me";

// ---------- Symmetric encryption (AES-256-GCM) for sensitive card data ----------
const encKey = crypto.createHash("sha256").update(APP_SECRET).digest();

export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encKey, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}.${tag.toString("hex")}.${enc.toString("hex")}`;
}

export function decrypt(payload: string): string {
  const [ivHex, tagHex, dataHex] = payload.split(".");
  const decipher = crypto.createDecipheriv("aes-256-gcm", encKey, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]).toString("utf8");
}

export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function generateOtp(): string {
  return String(crypto.randomInt(100000, 999999));
}

// ---------- References ----------
export function makeReference(prefix: string): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `${prefix}-${ts}${rand}`.slice(0, 24);
}

export function makeReferralCode(name: string): string {
  const base = name.replace(/[^a-zA-Z]/g, "").slice(0, 5).toUpperCase() || "CARD";
  return `${base}${crypto.randomInt(10000, 99999)}`;
}

// ---------- Money helpers (decimal-safe; DB stores numeric(.,2) strings) ----------
export function dec(v: Num | null | undefined): Decimal {
  if (v === null || v === undefined || (v as unknown) === "") return new Decimal(0);
  return new Decimal(v as string | number);
}

export function money(v: Num): string {
  return dec(v).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function addM(a: Num, b: Num): string { return dec(a).plus(dec(b)).toFixed(2); }
export function subM(a: Num, b: Num): string { return dec(a).minus(dec(b)).toFixed(2); }
export function mulM(a: Num, b: Num): string { return dec(a).mul(dec(b)).toFixed(2); }
export function gtM(a: Num, b: Num): boolean { return dec(a).gt(dec(b)); }
export function gteM(a: Num, b: Num): boolean { return dec(a).gte(dec(b)); }
export function isPos(v: Num): boolean { return dec(v).gt(0); }

export function formatMoney(v: Num, currency = "NGN"): string {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(money(v)));
  } catch {
    return `${currency} ${money(v)}`;
  }
}

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function formatDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function maskCode(code: string): string {
  if (code.length <= 6) return "••••";
  return `${code.slice(0, 3)}••••••${code.slice(-3)}`;
}

export function initials(name: string): string {
  return name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/** Safe {{variable}} template rendering — no code execution. */
export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) =>
    vars[key] !== undefined ? String(vars[key]) : `{{${key}}}`,
  );
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[character] ?? character);
}

/** Render trusted HTML templates with every variable escaped. */
export function renderHtmlTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) =>
    vars[key] !== undefined ? escapeHtml(String(vars[key])) : `{{${key}}}`,
  );
}
