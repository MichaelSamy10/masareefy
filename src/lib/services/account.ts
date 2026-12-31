import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { category, occurrence, recurring, transaction, user, wallet } from "@/lib/db/schema";
import { createDefaultCategories } from "./categories";
import { OWNER_ID } from "./owner";

/**
 * Runs at every sign-in, so a first sign-in that failed halfway is completed by the next one.
 * The site owner takes over the shared account. Everyone else starts with default categories.
 */
export async function prepareAccount(db: Db, userId: string, isOwner: boolean) {
  await db.transaction(async (tx) => {
    // Locks the user, so two sign-ins at the same moment do not both add categories
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
    if (isOwner && (await takeOverSharedAccount(tx, userId))) return;
    const [existing] = await tx
      .select({ id: category.id })
      .from(category)
      .where(eq(category.userId, userId))
      .limit(1);
    if (!existing) await createDefaultCategories(tx, userId);
  });
}

/** Moves everything from the shared account, then removes it. Returns false if nothing moved. */
async function takeOverSharedAccount(tx: Db, userId: string): Promise<boolean> {
  const [shared] = await tx
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, OWNER_ID))
    .for("update");
  if (!shared) return false;
  // Never mix two sets of data. The shared account stays as it is.
  const [used] = await tx
    .select({ id: wallet.id })
    .from(wallet)
    .where(eq(wallet.userId, userId))
    .limit(1);
  if (used) return false;

  // Without wallets these can only be unused, and they would clash with the ones moving in
  await tx.delete(category).where(eq(category.userId, userId));
  for (const table of [wallet, category, transaction, recurring, occurrence]) {
    await tx.update(table).set({ userId }).where(eq(table.userId, OWNER_ID));
  }
  await tx.delete(user).where(eq(user.id, OWNER_ID));
  return true;
}
