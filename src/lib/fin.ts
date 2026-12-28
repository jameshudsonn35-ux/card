import { sql, eq, and } from "drizzle-orm";
import { db } from "@/db";
import { wallets, ledgerAccounts, journalEntries, journalEntryLines } from "@/db/schema";
import { dec, money, Decimal } from "@/lib/core";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type DbOrTx = Tx | typeof db;

export class InsufficientFundsError extends Error {
  constructor(message = "Insufficient wallet balance") {
    super(message);
    this.name = "InsufficientFundsError";
  }
}

// ---------- Ledger accounts ----------
async function ensureAccount(
  tx: Tx,
  code: string,
  name: string,
  type: "asset" | "liability" | "equity" | "revenue" | "expense",
  currencyCode?: string,
): Promise<string> {
  const [existing] = await tx.select({ id: ledgerAccounts.id }).from(ledgerAccounts)
    .where(eq(ledgerAccounts.code, code)).limit(1);
  if (existing) return existing.id;
  const [created] = await tx.insert(ledgerAccounts).values({ code, name, type, currencyCode }).returning({ id: ledgerAccounts.id });
  return created.id;
}

export function walletAccountCode(userId: string, currency: string) {
  return `wallet:${userId}:${currency}`;
}

// ---------- Journal posting (must balance; idempotent by key) ----------
export type JournalLine = {
  accountCode: string;
  accountName?: string;
  accountType?: "asset" | "liability" | "equity" | "revenue" | "expense";
  currencyCode?: string;
  debit?: string;
  credit?: string;
};

export async function postJournal(
  tx: Tx,
  input: {
    reference: string;
    idempotencyKey: string;
    type: string;
    memo?: string;
    createdBy?: string | null;
    lines: JournalLine[];
  },
): Promise<string> {
  const totalDebit = input.lines.reduce((s, l) => s.plus(dec(l.debit ?? 0)), new Decimal(0));
  const totalCredit = input.lines.reduce((s, l) => s.plus(dec(l.credit ?? 0)), new Decimal(0));
  if (!totalDebit.eq(totalCredit) || totalDebit.lte(0)) {
    throw new Error(`Unbalanced journal entry: Dr ${totalDebit} / Cr ${totalCredit}`);
  }

  // Idempotency: if this key already exists, return the existing entry.
  const [dup] = await tx.select({ id: journalEntries.id }).from(journalEntries)
    .where(eq(journalEntries.idempotencyKey, input.idempotencyKey)).limit(1);
  if (dup) return dup.id;

  const [entry] = await tx.insert(journalEntries).values({
    reference: input.reference,
    idempotencyKey: input.idempotencyKey,
    type: input.type,
    memo: input.memo ?? null,
    createdBy: input.createdBy ?? null,
  }).returning({ id: journalEntries.id });

  for (const line of input.lines) {
    const accountId = await ensureAccount(
      tx,
      line.accountCode,
      line.accountName ?? line.accountCode,
      line.accountType ?? "asset",
      line.currencyCode,
    );
    await tx.insert(journalEntryLines).values({
      entryId: entry.id,
      accountId,
      debit: money(line.debit ?? 0),
      credit: money(line.credit ?? 0),
    });
  }
  return entry.id;
}

// ---------- Wallet helpers ----------
async function lockWallet(tx: Tx, userId: string, currency: string): Promise<{ id: string; balance: string }> {
  const result = await tx.execute(
    sql`SELECT id, balance FROM wallets WHERE user_id = ${userId} AND currency_code = ${currency} FOR UPDATE`,
  );
  const row = result.rows[0] as { id: string; balance: string } | undefined;
  if (row) return row;
  const [created] = await tx.insert(wallets).values({ userId, currencyCode: currency, balance: "0" })
    .returning({ id: wallets.id, balance: wallets.balance });
  return created;
}

async function setWalletBalance(tx: Tx, walletId: string, balance: string) {
  await tx.update(wallets).set({ balance: money(balance), updatedAt: new Date() }).where(eq(wallets.id, walletId));
}

export async function creditWallet(
  tx: Tx,
  input: {
    userId: string; currency: string; amount: string;
    reference: string; type: string; memo?: string;
    contra: { code: string; name: string; type: "asset" | "liability" | "equity" | "revenue" | "expense" };
    idempotencyKey: string; createdBy?: string | null;
  },
): Promise<{ entryId: string; balance: string }> {
  if (!dec(input.amount).gt(0)) throw new Error("Credit amount must be positive");
  const wallet = await lockWallet(tx, input.userId, input.currency);
  const entryId = await postJournal(tx, {
    reference: input.reference,
    idempotencyKey: input.idempotencyKey,
    type: input.type,
    memo: input.memo,
    createdBy: input.createdBy,
    lines: [
      { accountCode: input.contra.code, accountName: input.contra.name, accountType: input.contra.type, currencyCode: input.currency, debit: input.amount },
      { accountCode: walletAccountCode(input.userId, input.currency), accountName: "Customer wallet", accountType: "liability", currencyCode: input.currency, credit: input.amount },
    ],
  });
  const newBalance = dec(wallet.balance).plus(input.amount);
  await setWalletBalance(tx, wallet.id, newBalance.toFixed(2));
  return { entryId, balance: newBalance.toFixed(2) };
}

export async function debitWallet(
  tx: Tx,
  input: {
    userId: string; currency: string; amount: string;
    reference: string; type: string; memo?: string;
    contra: { code: string; name: string; type: "asset" | "liability" | "equity" | "revenue" | "expense" };
    idempotencyKey: string; createdBy?: string | null;
  },
): Promise<{ entryId: string; balance: string }> {
  if (!dec(input.amount).gt(0)) throw new Error("Debit amount must be positive");
  const wallet = await lockWallet(tx, input.userId, input.currency);
  if (dec(wallet.balance).lt(input.amount)) throw new InsufficientFundsError();
  const entryId = await postJournal(tx, {
    reference: input.reference,
    idempotencyKey: input.idempotencyKey,
    type: input.type,
    memo: input.memo,
    createdBy: input.createdBy,
    lines: [
      { accountCode: walletAccountCode(input.userId, input.currency), accountName: "Customer wallet", accountType: "liability", currencyCode: input.currency, debit: input.amount },
      { accountCode: input.contra.code, accountName: input.contra.name, accountType: input.contra.type, currencyCode: input.currency, credit: input.amount },
    ],
  });
  const newBalance = dec(wallet.balance).minus(input.amount);
  await setWalletBalance(tx, wallet.id, newBalance.toFixed(2));
  return { entryId, balance: newBalance.toFixed(2) };
}

/** Move funds from available balance into a withdrawal hold sub-account. */
export async function holdForWithdrawal(
  tx: Tx,
  input: { userId: string; currency: string; amount: string; reference: string; idempotencyKey: string },
): Promise<string> {
  const { entryId } = await debitWallet(tx, {
    userId: input.userId,
    currency: input.currency,
    amount: input.amount,
    reference: input.reference,
    type: "withdrawal_hold",
    memo: "Funds reserved for withdrawal",
    contra: { code: `withdraw_hold:${input.userId}:${input.currency}`, name: "Withdrawal hold", type: "liability" },
    idempotencyKey: input.idempotencyKey,
  });
  return entryId;
}

/** Release a withdrawal hold back to available balance (reversal). */
export async function releaseWithdrawalHold(
  tx: Tx,
  input: { userId: string; currency: string; amount: string; reference: string; idempotencyKey: string; createdBy?: string },
): Promise<string> {
  const { entryId } = await creditWallet(tx, {
    userId: input.userId,
    currency: input.currency,
    amount: input.amount,
    reference: input.reference,
    type: "withdrawal_reversal",
    memo: "Withdrawal hold released",
    contra: { code: `withdraw_hold:${input.userId}:${input.currency}`, name: "Withdrawal hold", type: "liability" },
    idempotencyKey: input.idempotencyKey,
    createdBy: input.createdBy,
  });
  return entryId;
}

/** Settle a processed withdrawal against platform cash (funds leave the platform). */
export async function settleWithdrawal(
  tx: Tx,
  input: { userId: string; currency: string; amount: string; reference: string; idempotencyKey: string; createdBy?: string },
): Promise<string> {
  const holdCode = `withdraw_hold:${input.userId}:${input.currency}`;
  const holdId = await ensureAccount(tx, holdCode, "Withdrawal hold", "liability", input.currency);
  const cashId = await ensureAccount(tx, `cash:payout:${input.currency}`, "Payout clearing", "asset", input.currency);
  // Guard against double-settlement via idempotency key.
  const [dup] = await tx.select({ id: journalEntries.id }).from(journalEntries)
    .where(eq(journalEntries.idempotencyKey, input.idempotencyKey)).limit(1);
  if (dup) return dup.id;

  const [holdRow] = await tx.execute(
    sql`SELECT COALESCE(SUM(credit) - SUM(debit),0) AS bal FROM journal_entry_lines WHERE account_id = ${holdId}`,
  ).then((r) => r.rows as { bal: string }[]);
  if (dec(holdRow?.bal ?? 0).lt(input.amount)) {
    throw new Error("Withdrawal hold balance insufficient for settlement");
  }

  const [entry] = await tx.insert(journalEntries).values({
    reference: input.reference,
    idempotencyKey: input.idempotencyKey,
    type: "withdrawal_settle",
    memo: "Withdrawal paid out",
    createdBy: input.createdBy ?? null,
  }).returning({ id: journalEntries.id });
  await tx.insert(journalEntryLines).values([
    { entryId: entry.id, accountId: holdId, debit: money(input.amount), credit: "0" },
    { entryId: entry.id, accountId: cashId, debit: "0", credit: money(input.amount) },
  ]);
  return entry.id;
}

// ---------- Balance queries ----------
export async function getWalletBalance(userId: string, currency: string): Promise<string> {
  const [w] = await db.select({ balance: wallets.balance }).from(wallets)
    .where(and(eq(wallets.userId, userId), eq(wallets.currencyCode, currency))).limit(1);
  return w?.balance ?? "0";
}

export async function getWalletTotals(userId: string, currency: string) {
  const rows = await db.execute(sql`
    SELECT l.debit, l.credit, e.type
    FROM journal_entry_lines l
    JOIN journal_entries e ON e.id = l.entry_id
    JOIN ledger_accounts a ON a.id = l.account_id
    WHERE a.code = ${walletAccountCode(userId, currency)}
  `);
  let credited = new Decimal(0);
  let debited = new Decimal(0);
  let held = new Decimal(0);
  for (const r of rows.rows as { debit: string; credit: string; type: string }[]) {
    credited = credited.plus(r.credit);
    debited = debited.plus(r.debit);
  }
  const holdRows = await db.execute(sql`
    SELECT COALESCE(SUM(l.credit) - SUM(l.debit),0) AS bal
    FROM journal_entry_lines l
    JOIN ledger_accounts a ON a.id = l.account_id
    WHERE a.code = ${`withdraw_hold:${userId}:${currency}`}
  `);
  held = dec((holdRows.rows as { bal: string }[])[0]?.bal ?? 0);
  return {
    totalCredited: credited.toFixed(2),
    totalDebited: debited.toFixed(2),
    pending: held.toFixed(2),
  };
}
