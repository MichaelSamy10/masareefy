import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { transaction, wallet } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { formatMoney } from "@/lib/money";
import { today } from "@/lib/dates";
import type { WalletView } from "@/lib/types";

/** Balance = opening balance + money in - money out. Not stored, so it always matches the transactions.
 * Columns are written with the table name so the subquery does not read them from transaction. */
const balance = sql<number>`"wallet"."opening_balance" + coalesce((
  select sum(case
    when t.to_wallet_id = "wallet"."id" then t.amount
    when t.kind = 'income' then t.amount
    else -t.amount end)
  from ${transaction} t
  where t.user_id = "wallet"."user_id" and (
    t.wallet_id = "wallet"."id"
    or t.to_wallet_id = "wallet"."id"
    or "wallet"."id" = any(t.also_wallet_ids))
), 0)`.mapWith(Number);

/** All of the user's wallets in the order they chose, archived ones included. */
export async function listWallets(db: Db, userId: string): Promise<WalletView[]> {
  const rows = await db
    .select({ wallet, balance })
    .from(wallet)
    .where(eq(wallet.userId, userId))
    .orderBy(asc(wallet.position), asc(wallet.createdAt), asc(wallet.id));
  return rows.map(({ wallet: w, balance }) => ({
    id: w.id,
    name: w.name,
    color: w.color,
    openingBalance: w.openingBalance,
    balance,
    inTotal: w.inTotal,
    archived: w.archivedAt !== null,
  }));
}

/**
 * Locks wallets until the transaction ends, so two simultaneous changes cannot overdraw one.
 * Ordering by id prevents deadlocks. Rejects any wallet that is not the user's.
 */
export async function lockWallets(tx: Db, userId: string, ids: string[]) {
  const unique = [...new Set(ids)];
  const rows = await tx
    .select()
    .from(wallet)
    .where(and(eq(wallet.userId, userId), inArray(wallet.id, unique)))
    .orderBy(asc(wallet.id))
    .for("update");
  if (rows.length !== unique.length) throw new AppError("المحفظة مش موجودة.");
  return new Map(rows.map((row) => [row.id, row]));
}

/** Call after every change, before commit. A negative balance rolls the whole change back. */
export async function assertNotNegative(tx: Db, ids: string[]) {
  const rows = await tx
    .select({ name: wallet.name, balance })
    .from(wallet)
    .where(inArray(wallet.id, [...new Set(ids)]));
  const short = rows.find((row) => row.balance < 0);
  if (short) {
    throw new AppError(`رصيد "${short.name}" مش كفاية. ناقص ${formatMoney(-short.balance)}.`);
  }
}

export type WalletInput = { name: string; color: string; openingBalance: number };

export async function createWallet(db: Db, userId: string, input: WalletInput) {
  const last = db
    .select({ position: sql`coalesce(max(${wallet.position}), -1) + 1` })
    .from(wallet)
    .where(eq(wallet.userId, userId));
  await db.insert(wallet).values({ userId, ...input, position: sql`(${last})` });
}

export async function updateWallet(db: Db, userId: string, id: string, input: WalletInput) {
  await db.transaction(async (tx) => {
    await lockWallets(tx, userId, [id]);
    await tx.update(wallet).set(input).where(eq(wallet.id, id));
    await assertNotNegative(tx, [id]);
  });
}

/** Records the difference between the current balance and the real one, dated today. */
export async function adjustBalance(
  db: Db,
  userId: string,
  id: string,
  { balance: actual, note }: { balance: number; note: string },
) {
  await db.transaction(async (tx) => {
    const locked = await lockWallets(tx, userId, [id]);
    if (locked.get(id)!.archivedAt) throw new AppError("المحفظة دي مؤرشفة. رجعها الأول.");
    const [row] = await tx.select({ balance }).from(wallet).where(eq(wallet.id, id));
    const difference = actual - row.balance;
    if (!difference) throw new AppError("الرصيد مظبوط، مفيش فرق يتسجل.");
    await tx.insert(transaction).values({
      userId,
      kind: difference > 0 ? "income" : "expense",
      adjustment: true,
      amount: Math.abs(difference),
      walletId: id,
      note,
      date: today(),
    });
  });
}

export async function setWalletArchived(db: Db, userId: string, id: string, archived: boolean) {
  const rows = await db
    .update(wallet)
    .set({ archivedAt: archived ? new Date() : null })
    .where(and(eq(wallet.id, id), eq(wallet.userId, userId)))
    .returning({ id: wallet.id });
  if (!rows.length) throw new AppError("المحفظة مش موجودة.");
}

export async function setWalletInTotal(db: Db, userId: string, id: string, inTotal: boolean) {
  const rows = await db
    .update(wallet)
    .set({ inTotal })
    .where(and(eq(wallet.id, id), eq(wallet.userId, userId)))
    .returning({ id: wallet.id });
  if (!rows.length) throw new AppError("المحفظة مش موجودة.");
}

/** Saves a new order. Wallets missing from the list, such as archived ones, go after it. */
export async function reorderWallets(db: Db, userId: string, ids: string[]) {
  await db.transaction(async (tx) => {
    const all = (await listWallets(tx, userId)).map((w) => w.id);
    if (new Set(ids).size !== ids.length || ids.some((id) => !all.includes(id))) {
      throw new AppError("المحافظ اتغيرت. حدث الصفحة ورتبها تاني.");
    }
    await lockWallets(tx, userId, all);
    const order = [...ids, ...all.filter((id) => !ids.includes(id))];
    for (const [position, id] of order.entries()) {
      await tx.update(wallet).set({ position }).where(eq(wallet.id, id));
    }
  });
}
