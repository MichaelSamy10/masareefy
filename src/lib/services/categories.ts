import { and, asc, eq, ne } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { category } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import type { CategoryView, FlowKind } from "@/lib/types";

const DEFAULTS: [FlowKind, string, string][] = [
  ["expense", "أكل وشرب", "🍽️"],
  ["expense", "بقالة وسوبر ماركت", "🛒"],
  ["expense", "مواصلات وبنزين", "🚗"],
  ["expense", "إيجار وسكن", "🏠"],
  ["expense", "فواتير", "💡"],
  ["expense", "موبايل وإنترنت", "📱"],
  ["expense", "صحة", "💊"],
  ["expense", "لبس", "👕"],
  ["expense", "خروجات", "🎬"],
  ["expense", "تعليم", "📚"],
  ["expense", "هدايا", "🎁"],
  ["expense", "حاجات تانية", "📦"],
  ["income", "مرتب", "💼"],
  ["income", "شغل إضافي", "🧾"],
  ["income", "هدايا", "🎁"],
  ["income", "حاجات تانية", "📦"],
];

/** Called once, when the account is created. */
export async function createDefaultCategories(db: Db, userId: string) {
  const start = Date.now();
  await db
    .insert(category)
    .values(
      DEFAULTS.map(([kind, name, emoji], i) => ({
        userId,
        kind,
        name,
        emoji,
        createdAt: new Date(start + i),
      })),
    )
    .onConflictDoNothing();
}

export async function listCategories(db: Db, userId: string): Promise<CategoryView[]> {
  const rows = await db
    .select()
    .from(category)
    .where(eq(category.userId, userId))
    .orderBy(asc(category.createdAt), asc(category.id));
  return rows.map(({ id, kind, name, emoji, counted, archivedAt }) => ({
    id,
    kind,
    name,
    emoji,
    counted,
    archived: archivedAt !== null,
  }));
}

export async function requireCategory(db: Db, userId: string, id: string, kind: FlowKind) {
  const [row] = await db
    .select()
    .from(category)
    .where(and(eq(category.id, id), eq(category.userId, userId), eq(category.kind, kind)));
  if (!row) throw new AppError("اختار تصنيف من القائمة.");
  return row;
}

export type CategoryInput = { kind: FlowKind; name: string; emoji: string; counted?: boolean };

/** Restores a deleted category with the same name instead of creating a duplicate. */
export async function createCategory(db: Db, userId: string, input: CategoryInput) {
  const [existing] = await db
    .select()
    .from(category)
    .where(
      and(eq(category.userId, userId), eq(category.kind, input.kind), eq(category.name, input.name)),
    );
  if (existing && !existing.archivedAt) throw new AppError("في تصنيف بنفس الاسم.");
  if (existing) {
    await db
      .update(category)
      .set({ archivedAt: null, emoji: input.emoji, counted: input.counted })
      .where(eq(category.id, existing.id));
    return;
  }
  await db.insert(category).values({ userId, ...input });
}

export async function updateCategory(
  db: Db,
  userId: string,
  id: string,
  input: Omit<CategoryInput, "kind">,
) {
  const [row] = await db
    .select()
    .from(category)
    .where(and(eq(category.id, id), eq(category.userId, userId)));
  if (!row) throw new AppError("التصنيف مش موجود.");
  const [clash] = await db
    .select({ id: category.id })
    .from(category)
    .where(
      and(
        eq(category.userId, userId),
        eq(category.kind, row.kind),
        eq(category.name, input.name),
        ne(category.id, id),
      ),
    );
  if (clash) throw new AppError("في تصنيف بنفس الاسم، حالي أو محذوف. اختار اسم تاني.");
  await db.update(category).set(input).where(eq(category.id, id));
}

/** Deleting archives: it leaves the pickers, and old transactions keep its name. */
export async function archiveCategory(db: Db, userId: string, id: string) {
  const rows = await db
    .update(category)
    .set({ archivedAt: new Date() })
    .where(and(eq(category.id, id), eq(category.userId, userId)))
    .returning({ id: category.id });
  if (!rows.length) throw new AppError("التصنيف مش موجود.");
}
