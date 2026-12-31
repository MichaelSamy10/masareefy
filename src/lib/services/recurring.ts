import { and, asc, eq } from "drizzle-orm";
import { addMonths, dueDate, firstMonthFor, today } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { occurrence, recurring } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import type { FlowKind, PendingReason, PendingView, RecurringMode, RecurringView } from "@/lib/types";
import { requireCategory } from "./categories";
import { insertTransaction } from "./transactions";
import { listWallets, lockWallets } from "./wallets";

type Rule = typeof recurring.$inferSelect;

export type RecurringInput = {
  kind: FlowKind;
  name: string;
  amount: number;
  walletId: string;
  categoryId: string;
  dayOfMonth: number;
  mode: RecurringMode;
};

const toView = (rule: Rule): RecurringView => ({
  id: rule.id,
  kind: rule.kind,
  name: rule.name,
  amount: rule.amount,
  walletId: rule.walletId,
  categoryId: rule.categoryId,
  dayOfMonth: rule.dayOfMonth,
  mode: rule.mode,
  active: rule.active,
  nextMonth: rule.nextMonth,
});

/**
 * بيسجل كل المواعيد اللي جت لحد النهارده.
 *
 * بيتنادى قبل أي صفحة أو تعديل، فمش محتاجين cron: الرصيد ما بيتغيرش غير من جوه التطبيق،
 * وكل تغيير بيسبقه النداء ده. يعني النتيجة زي ما تكون العملية اتسجلت في يومها بالظبط.
 */
export async function processDue(db: Db, userId: string, todayDate = today()) {
  await db.transaction(async (tx) => {
    // القفل بيخلي صفحتين مفتوحين مع بعض ما يسجلوش نفس الميعاد مرتين
    const rules = await tx
      .select()
      .from(recurring)
      .where(and(eq(recurring.userId, userId), eq(recurring.active, true)))
      .orderBy(asc(recurring.id))
      .for("update");

    const due: { rule: Rule; month: string; date: string }[] = [];
    for (const rule of rules) {
      let month = rule.nextMonth;
      for (let date = dueDate(month, rule.dayOfMonth); date <= todayDate; ) {
        due.push({ rule, month, date });
        month = addMonths(month, 1);
        date = dueDate(month, rule.dayOfMonth);
      }
      if (month !== rule.nextMonth) {
        await tx.update(recurring).set({ nextMonth: month }).where(eq(recurring.id, rule.id));
      }
    }
    if (!due.length) return;

    // بترتيب المواعيد، والدخل قبل المصروف في نفس اليوم
    due.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        Number(a.rule.kind === "expense") - Number(b.rule.kind === "expense"),
    );
    await lockWallets(tx, userId, due.map(({ rule }) => rule.walletId));

    for (const { rule, month, date } of due) {
      const reason = await pendingReasonFor(tx, userId, rule);
      const transactionId = reason
        ? null
        : await insertTransaction(tx, userId, {
            kind: rule.kind,
            amount: rule.amount,
            walletId: rule.walletId,
            toWalletId: null,
            categoryId: rule.categoryId,
            note: rule.name,
            date,
          });
      await tx.insert(occurrence).values({
        userId,
        recurringId: rule.id,
        month,
        dueDate: date,
        status: reason ? "pending" : "done",
        reason,
        transactionId,
      });
    }
  });
}

async function pendingReasonFor(tx: Db, userId: string, rule: Rule): Promise<PendingReason | null> {
  if (rule.mode === "confirm") return "confirm";
  const wallet = (await listWallets(tx, userId)).find((w) => w.id === rule.walletId)!;
  const category = await requireCategory(tx, userId, rule.categoryId, rule.kind);
  if (wallet.archived || category.archivedAt) return "archived";
  if (rule.kind === "expense" && wallet.balance < rule.amount) return "insufficient";
  return null;
}

export async function listRecurring(db: Db, userId: string): Promise<RecurringView[]> {
  const rows = await db
    .select()
    .from(recurring)
    .where(eq(recurring.userId, userId))
    .orderBy(asc(recurring.dayOfMonth), asc(recurring.createdAt));
  return rows.map(toView);
}

export async function listPending(db: Db, userId: string): Promise<PendingView[]> {
  const rows = await db
    .select()
    .from(occurrence)
    .innerJoin(recurring, eq(recurring.id, occurrence.recurringId))
    .where(and(eq(occurrence.userId, userId), eq(occurrence.status, "pending")))
    .orderBy(asc(occurrence.dueDate), asc(occurrence.createdAt));
  return rows.map((row) => ({
    id: row.occurrence.id,
    dueDate: row.occurrence.dueDate,
    reason: row.occurrence.reason ?? "confirm",
    recurring: toView(row.recurring),
  }));
}

async function validate(tx: Db, userId: string, input: RecurringInput) {
  const wallet = (await lockWallets(tx, userId, [input.walletId])).get(input.walletId)!;
  if (wallet.archivedAt) throw new AppError("المحفظة دي مؤرشفة. اختار غيرها.");
  const category = await requireCategory(tx, userId, input.categoryId, input.kind);
  if (category.archivedAt) throw new AppError("التصنيف ده محذوف. اختار غيره.");
}

async function lockRule(tx: Db, userId: string, id: string) {
  const [rule] = await tx
    .select()
    .from(recurring)
    .where(and(eq(recurring.id, id), eq(recurring.userId, userId)))
    .for("update");
  if (!rule) throw new AppError("العملية الثابتة مش موجودة.");
  return rule;
}

const later = (a: string, b: string) => (a > b ? a : b);

export async function createRecurring(
  db: Db,
  userId: string,
  input: RecurringInput,
  todayDate = today(),
) {
  await db.transaction(async (tx) => {
    await validate(tx, userId, input);
    await tx
      .insert(recurring)
      .values({ userId, ...input, nextMonth: firstMonthFor(input.dayOfMonth, todayDate) });
  });
}

/** التعديل بيسري على المواعيد الجاية بس. */
export async function updateRecurring(
  db: Db,
  userId: string,
  id: string,
  input: RecurringInput,
  todayDate = today(),
) {
  await db.transaction(async (tx) => {
    const rule = await lockRule(tx, userId, id);
    await validate(tx, userId, input);
    // later: لو الشهر ده اتسجل خلاص، تغيير اليوم ما يسجلوش تاني
    const nextMonth = later(rule.nextMonth, firstMonthFor(input.dayOfMonth, todayDate));
    await tx.update(recurring).set({ ...input, nextMonth }).where(eq(recurring.id, id));
  });
}

/** الشهور اللي عدت والعملية متوقفة مش بتتسجل لما ترجع. */
export async function setRecurringActive(
  db: Db,
  userId: string,
  id: string,
  active: boolean,
  todayDate = today(),
) {
  await db.transaction(async (tx) => {
    const rule = await lockRule(tx, userId, id);
    const nextMonth = later(rule.nextMonth, firstMonthFor(rule.dayOfMonth, todayDate));
    await tx.update(recurring).set({ active, nextMonth }).where(eq(recurring.id, id));
  });
}

/** العمليات اللي اتسجلت منها قبل كده بتفضل، والمعلقة بتتمسح معاها. */
export async function deleteRecurring(db: Db, userId: string, id: string) {
  await db.transaction(async (tx) => {
    await lockRule(tx, userId, id);
    await tx.delete(recurring).where(eq(recurring.id, id));
  });
}

async function lockPending(tx: Db, userId: string, id: string) {
  const [row] = await tx
    .select()
    .from(occurrence)
    .where(
      and(eq(occurrence.id, id), eq(occurrence.userId, userId), eq(occurrence.status, "pending")),
    )
    .for("update");
  if (!row) throw new AppError("العملية دي اتأكدت أو اتلغت قبل كده.");
  return row;
}

export type ConfirmInput = {
  amount: number;
  walletId: string;
  categoryId: string;
  note: string;
  date: string;
};

export async function confirmPending(db: Db, userId: string, id: string, input: ConfirmInput) {
  await db.transaction(async (tx) => {
    const pending = await lockPending(tx, userId, id);
    const [rule] = await tx.select().from(recurring).where(eq(recurring.id, pending.recurringId));
    const transactionId = await insertTransaction(tx, userId, {
      ...input,
      kind: rule.kind,
      toWalletId: null,
    });
    await tx
      .update(occurrence)
      .set({ status: "done", reason: null, transactionId })
      .where(eq(occurrence.id, id));
  });
}

export async function skipPending(db: Db, userId: string, id: string) {
  await db.transaction(async (tx) => {
    await lockPending(tx, userId, id);
    await tx
      .update(occurrence)
      .set({ status: "skipped", reason: null })
      .where(eq(occurrence.id, id));
  });
}
