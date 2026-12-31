import { and, asc, eq } from "drizzle-orm";
import { addMonths, dueDate, firstMonthFor, today } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { occurrence, recurring } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import type { FlowKind, PendingReason, PendingView, RecurringMode, RecurringView } from "@/lib/types";
import { requireCategory } from "./categories";
import { insertTransaction, otherWallets } from "./transactions";
import { listWallets, lockWallets } from "./wallets";

type Rule = typeof recurring.$inferSelect;

export type RecurringInput = {
  kind: FlowKind;
  name: string;
  amount: number;
  walletId: string;
  alsoWalletIds?: string[];
  categoryId: string;
  dayOfMonth: number;
  mode: RecurringMode;
};

const walletsOf = (rule: Pick<Rule, "walletId" | "alsoWalletIds">) => [
  rule.walletId,
  ...rule.alsoWalletIds,
];

const toView = (rule: Rule): RecurringView => ({
  id: rule.id,
  kind: rule.kind,
  name: rule.name,
  amount: rule.amount,
  walletId: rule.walletId,
  alsoWalletIds: rule.alsoWalletIds,
  categoryId: rule.categoryId,
  dayOfMonth: rule.dayOfMonth,
  mode: rule.mode,
  active: rule.active,
  nextMonth: rule.nextMonth,
});

/**
 * Records everything that is due up to today.
 *
 * Called before every page and change, so no cron is needed: balances only change inside the
 * app, and this runs before each change. The result is the same as recording on the due date.
 */
export async function processDue(db: Db, userId: string, todayDate = today()) {
  // Usually nothing is due, and this single read is cheaper than opening a transaction
  const active = await db
    .select({ month: recurring.nextMonth, day: recurring.dayOfMonth })
    .from(recurring)
    .where(and(eq(recurring.userId, userId), eq(recurring.active, true)));
  if (!active.some(({ month, day }) => dueDate(month, day) <= todayDate)) return;

  await db.transaction(async (tx) => {
    // The lock stops two pages loading together from recording the same due date twice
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

    // In due-date order, with income before expenses on the same day
    due.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        Number(a.rule.kind === "expense") - Number(b.rule.kind === "expense"),
    );
    await lockWallets(tx, userId, due.flatMap(({ rule }) => walletsOf(rule)));

    for (const { rule, month, date } of due) {
      const reason = await pendingReasonFor(tx, userId, rule);
      const transactionId = reason
        ? null
        : await insertTransaction(tx, userId, {
            kind: rule.kind,
            amount: rule.amount,
            walletId: rule.walletId,
            alsoWalletIds: rule.alsoWalletIds,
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
  const wallets = (await listWallets(tx, userId)).filter((w) => walletsOf(rule).includes(w.id));
  const category = await requireCategory(tx, userId, rule.categoryId, rule.kind);
  if (wallets.some((w) => w.archived) || category.archivedAt) return "archived";
  if (rule.kind === "expense" && wallets.some((w) => w.balance < rule.amount)) {
    return "insufficient";
  }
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
  const alsoWalletIds = otherWallets(input);
  const wallets = await lockWallets(tx, userId, [input.walletId, ...alsoWalletIds]);
  if ([...wallets.values()].some((w) => w.archivedAt)) throw new AppError("المحفظة دي مؤرشفة. اختار غيرها.");
  const category = await requireCategory(tx, userId, input.categoryId, input.kind);
  if (category.archivedAt) throw new AppError("التصنيف ده محذوف. اختار غيره.");
  return { ...input, alsoWalletIds };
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
    const rule = await validate(tx, userId, input);
    await tx
      .insert(recurring)
      .values({ userId, ...rule, nextMonth: firstMonthFor(input.dayOfMonth, todayDate) });
  });
}

/** Edits apply to future due dates only. */
export async function updateRecurring(
  db: Db,
  userId: string,
  id: string,
  input: RecurringInput,
  todayDate = today(),
) {
  await db.transaction(async (tx) => {
    const rule = await lockRule(tx, userId, id);
    const values = await validate(tx, userId, input);
    // later: if this month is already recorded, changing the day must not record it again
    const nextMonth = later(rule.nextMonth, firstMonthFor(input.dayOfMonth, todayDate));
    await tx.update(recurring).set({ ...values, nextMonth }).where(eq(recurring.id, id));
  });
}

/** Months that pass while an item is paused are not recorded when it resumes. */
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

/** Transactions already recorded stay. Pending ones are deleted with the item. */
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
  alsoWalletIds?: string[];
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
