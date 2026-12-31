import { and, arrayContains, desc, eq, gte, lte, or } from "drizzle-orm";
import { monthEnd, monthStart, today } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { transaction } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import type { TransactionKind, TransactionView } from "@/lib/types";
import { requireCategory } from "./categories";
import { assertNotNegative, lockWallets } from "./wallets";

export type TransactionInput = {
  kind: TransactionKind;
  amount: number;
  walletId: string;
  alsoWalletIds?: string[];
  toWalletId: string | null;
  categoryId: string | null;
  note: string;
  date: string;
};

type Row = typeof transaction.$inferSelect;

const walletsOf = (t: Pick<Row, "walletId" | "alsoWalletIds" | "toWalletId">) => [
  t.walletId,
  ...t.alsoWalletIds,
  ...(t.toWalletId ? [t.toWalletId] : []),
];

async function validate(tx: Db, userId: string, input: Values, previous?: Row) {
  if (input.date > today()) throw new AppError("التاريخ ما ينفعش يكون بعد النهارده.");
  if (input.kind === "transfer" && (!input.toWalletId || input.toWalletId === input.walletId)) {
    throw new AppError("اختار محفظتين مختلفتين للتحويل.");
  }
  const previousWallets = previous ? walletsOf(previous) : [];
  const wallets = await lockWallets(tx, userId, [...walletsOf(input), ...previousWallets]);
  // Old transactions on an archived wallet can be edited, but no new ones can be added to it
  for (const id of walletsOf(input)) {
    if (wallets.get(id)!.archivedAt && !previousWallets.includes(id)) {
      throw new AppError("المحفظة دي مؤرشفة. رجعها الأول أو اختار غيرها.");
    }
  }
  if (input.kind !== "transfer") {
    const category = await requireCategory(tx, userId, input.categoryId ?? "", input.kind);
    if (category.archivedAt && previous?.categoryId !== category.id) {
      throw new AppError("التصنيف ده محذوف. اختار غيره.");
    }
  }
  return [...wallets.keys()];
}

/** The extra wallets without repeats, and without the main one. */
export const otherWallets = (input: { walletId: string; alsoWalletIds?: string[] }) =>
  [...new Set(input.alsoWalletIds)].filter((id) => id !== input.walletId);

const values = (input: TransactionInput) => ({
  ...input,
  alsoWalletIds: input.kind === "transfer" ? [] : otherWallets(input),
  toWalletId: input.kind === "transfer" ? input.toWalletId : null,
  categoryId: input.kind === "transfer" ? null : input.categoryId,
});

type Values = ReturnType<typeof values>;

/** Must be called inside a transaction. */
export async function insertTransaction(tx: Db, userId: string, raw: TransactionInput) {
  const input = values(raw);
  const touched = await validate(tx, userId, input);
  const [row] = await tx
    .insert(transaction)
    .values({ userId, ...input })
    .returning({ id: transaction.id });
  await assertNotNegative(tx, touched);
  return row.id;
}

export function createTransaction(db: Db, userId: string, input: TransactionInput) {
  return db.transaction((tx) => insertTransaction(tx, userId, input));
}

async function lockTransaction(tx: Db, userId: string, id: string) {
  const [row] = await tx
    .select()
    .from(transaction)
    .where(and(eq(transaction.id, id), eq(transaction.userId, userId)))
    .for("update");
  if (!row) throw new AppError("العملية مش موجودة. ممكن تكون اتمسحت.");
  return row;
}

export async function updateTransaction(db: Db, userId: string, id: string, raw: TransactionInput) {
  await db.transaction(async (tx) => {
    const input = values(raw);
    const previous = await lockTransaction(tx, userId, id);
    if (previous.adjustment) {
      throw new AppError("تعديل الرصيد ما بيتعدلش. امسحه وظبط الرصيد تاني.");
    }
    const touched = await validate(tx, userId, input, previous);
    await tx.update(transaction).set(input).where(eq(transaction.id, id));
    await assertNotNegative(tx, touched);
  });
}

/** Deleting spent income could make the balance negative, so it is blocked like any other change. */
export async function deleteTransaction(db: Db, userId: string, id: string) {
  await db.transaction(async (tx) => {
    const previous = await lockTransaction(tx, userId, id);
    const touched = walletsOf(previous);
    await lockWallets(tx, userId, touched);
    await tx.delete(transaction).where(eq(transaction.id, id));
    await assertNotNegative(tx, touched);
  });
}

export type TransactionFilter = { month: string; walletId?: string; categoryId?: string };

export async function listTransactions(
  db: Db,
  userId: string,
  { month, walletId, categoryId }: TransactionFilter,
): Promise<TransactionView[]> {
  return db
    .select({
      id: transaction.id,
      kind: transaction.kind,
      adjustment: transaction.adjustment,
      amount: transaction.amount,
      walletId: transaction.walletId,
      alsoWalletIds: transaction.alsoWalletIds,
      toWalletId: transaction.toWalletId,
      categoryId: transaction.categoryId,
      note: transaction.note,
      date: transaction.date,
    })
    .from(transaction)
    .where(
      and(
        eq(transaction.userId, userId),
        gte(transaction.date, monthStart(month)),
        lte(transaction.date, monthEnd(month)),
        walletId
          ? or(
              eq(transaction.walletId, walletId),
              eq(transaction.toWalletId, walletId),
              arrayContains(transaction.alsoWalletIds, [walletId]),
            )
          : undefined,
        categoryId ? eq(transaction.categoryId, categoryId) : undefined,
      ),
    )
    .orderBy(desc(transaction.date), desc(transaction.createdAt), desc(transaction.id));
}
