import { and, desc, eq, gte, lte, min, sum } from "drizzle-orm";
import { addMonths, monthEnd, monthOf, monthStart, today } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { transaction, wallet } from "@/lib/db/schema";

export type SpendingReport = {
  /** Only wallets that count in the total, like byCategory. */
  total: number;
  /** Highest spending first. */
  byCategory: { categoryId: string; amount: number }[];
  /** Every wallet, whether it counts in the total or not. */
  byWallet: Record<string, number>;
};

/** Spending for the month. Transfers and income are not counted. */
export async function monthlySpending(
  db: Db,
  userId: string,
  month: string,
): Promise<SpendingReport> {
  const amount = sum(transaction.amount).mapWith(Number);
  const inMonth = and(
    eq(transaction.userId, userId),
    eq(transaction.kind, "expense"),
    gte(transaction.date, monthStart(month)),
    lte(transaction.date, monthEnd(month)),
  );
  const [categories, wallets] = await Promise.all([
    db
      .select({ categoryId: transaction.categoryId, amount })
      .from(transaction)
      .innerJoin(wallet, eq(wallet.id, transaction.walletId))
      .where(and(inMonth, eq(wallet.inTotal, true)))
      .groupBy(transaction.categoryId)
      .orderBy(desc(sum(transaction.amount)), transaction.categoryId),
    db
      .select({ walletId: transaction.walletId, amount })
      .from(transaction)
      .where(inMonth)
      .groupBy(transaction.walletId),
  ]);
  return {
    total: categories.reduce((total, row) => total + row.amount, 0),
    byCategory: categories.map((row) => ({ categoryId: row.categoryId!, amount: row.amount })),
    byWallet: Object.fromEntries(wallets.map((row) => [row.walletId, row.amount])),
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
