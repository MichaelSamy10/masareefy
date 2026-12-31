import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { createDefaultCategories } from "./categories";

export const OWNER_ID = "owner";

/** Returns the shared account used while sign-in is off, creating it on the first visit. */
export async function getOwner(db: Db) {
  const find = () => db.select().from(user).where(eq(user.id, OWNER_ID));
  const [existing] = await find();
  if (existing) return existing;
  await db.transaction(async (tx) => {
    const created = await tx
      .insert(user)
      .values({ id: OWNER_ID, name: OWNER_ID, email: "owner@localhost" })
      .onConflictDoNothing()
      .returning({ id: user.id });
    if (created.length) await createDefaultCategories(tx, OWNER_ID);
  });
  const [owner] = await find();
  return owner;
}
