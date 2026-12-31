import { expect, it } from "vitest";
import { listCategories } from "@/lib/services/categories";
import { getOwner, OWNER_ID } from "@/lib/services/owner";
import { testDb } from "./helpers";

it("creates the shared account once, even when two pages load together", async () => {
  const db = await testDb();
  await Promise.all([getOwner(db), getOwner(db)]);
  expect((await getOwner(db)).id).toBe(OWNER_ID);
  expect(await db.query.user.findMany()).toHaveLength(1);
  expect(await listCategories(db, OWNER_ID)).toHaveLength(16);
});
