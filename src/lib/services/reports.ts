import { and, desc, eq, gte, lte, min, sql, sum } from "drizzle-orm";
import { addMonths, monthEnd, monthOf, monthStart, today } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { category, transaction } from "@/lib/db/schema";

export type SpendingReport = {
  /** Only money in an active wallet that counts in the total, like byCategory. */
  total: number;
  /** Highest spending first. */
  byCategory: { categoryId: string; amount: number }[];
  /** Every wallet, whether it counts in the total or not. */
  byWallet: Record<string, number>;
};

/** Spending for the month. Transfers, balance corrections, income and categories the user left out
 * are not counted. */
export async function monthlySpending(
  db: Db,
  userId: string,
  month: string,
): Promise<SpendingReport> {
  const amount = sum(transaction.amount).mapWith(Number);
  const inMonth = and(
    eq(transaction.userId, userId),
    eq(transaction.kind, "expense"),
    eq(transaction.adjustment, false),
    gte(transaction.date, monthStart(month)),
    lte(transaction.date, monthEnd(month)),
  );
  const countedCategory = and(eq(category.id, transaction.categoryId), eq(category.counted, true));
  // Written with table names so the subquery does not mix its columns with the outer ones
  const counted = sql`exists (
    select 1 from "wallet" w
    where w.in_total and w.archived_at is null
      and (w.id = "transaction"."wallet_id" or w.id = any("transaction"."also_wallet_ids")))`;
  const [categories, wallets] = await Promise.all([
    db
      .select({ categoryId: transaction.categoryId, amount })
      .from(transaction)
      .innerJoin(category, countedCategory)
      .where(and(inMonth, counted))
      .groupBy(transaction.categoryId)
      .orderBy(desc(sum(transaction.amount)), transaction.categoryId),
    db
      .select({
        walletId: transaction.walletId,
        alsoWalletIds: transaction.alsoWalletIds,
        amount,
      })
      .from(transaction)
      .innerJoin(category, countedCategory)
      .where(inMonth)
      .groupBy(transaction.walletId, transaction.alsoWalletIds),
  ]);
  const byWallet: Record<string, number> = {};
  for (const row of wallets) {
    for (const id of [row.walletId, ...row.alsoWalletIds]) {
      byWallet[id] = (byWallet[id] ?? 0) + row.amount;
    }
  }
  return {
    total: categories.reduce((total, row) => total + row.amount, 0),
    byCategory: categories.map((row) => ({ categoryId: row.categoryId!, amount: row.amount })),
    byWallet,
  };
}

/** Selectable months: from the first transaction to the current month, newest first. */
export async function availableMonths(
  db: Db,
  userId: string,
  selected = monthOf(today()),
): Promise<string[]> {
  const [row] = await db
    .select({ first: min(transaction.date) })
    .from(transaction)
    .where(eq(transaction.userId, userId));
  const current = monthOf(today());
  const earliest = row?.first ? monthOf(row.first) : current;
  // An older month opened from a link still has to appear in the list
  const first = selected < earliest ? selected : earliest;
  const months: string[] = [];
  for (let month = current; month >= first; month = addMonths(month, -1)) months.push(month);
  return months;
}
