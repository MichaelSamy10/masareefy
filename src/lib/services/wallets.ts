import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { transaction, wallet } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { formatMoney } from "@/lib/money";
import type { WalletView } from "@/lib/types";

/** الرصيد = الرصيد الافتتاحي + كل اللي دخل - كل اللي خرج. مش بيتخزن، فمستحيل يختلف عن العمليات.
 * الأعمدة مكتوبة باسم الجدول صراحة عشان جوه الـ subquery ما تتفسرش على جدول العمليات. */
const balance = sql<number>`"wallet"."opening_balance" + coalesce((
  select sum(case
    when t.to_wallet_id = "wallet"."id" then t.amount
    when t.kind = 'income' then t.amount
    else -t.amount end)
  from ${transaction} t
  where t.wallet_id = "wallet"."id" or t.to_wallet_id = "wallet"."id"
), 0)`.mapWith(Number);

/** كل محافظ المستخدم، والمؤرشفة معاهم. */
export async function listWallets(db: Db, userId: string): Promise<WalletView[]> {
  const rows = await db
    .select({ wallet, balance })
    .from(wallet)
    .where(eq(wallet.userId, userId))
    .orderBy(asc(wallet.createdAt), asc(wallet.id));
  return rows.map(({ wallet: w, balance }) => ({
    id: w.id,
    name: w.name,
    color: w.color,
    openingBalance: w.openingBalance,
    balance,
    archived: w.archivedAt !== null,
  }));
}

/**
 * بيقفل المحافظ لحد آخر الـ transaction، عشان عمليتين في نفس اللحظة ما ينزلوش الرصيد تحت الصفر.
 * الترتيب بالـ id بيمنع الـ deadlock. وبيرفض أي محفظة مش بتاعة المستخدم.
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

/** بيتنادى بعد أي تغيير وقبل الـ commit. لو رصيد محفظة بقى بالسالب، كل التغيير بيترجع. */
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
  await db.insert(wallet).values({ userId, ...input });
}

export async function updateWallet(db: Db, userId: string, id: string, input: WalletInput) {
  await db.transaction(async (tx) => {
    await lockWallets(tx, userId, [id]);
    await tx.update(wallet).set(input).where(eq(wallet.id, id));
    await assertNotNegative(tx, [id]);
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
