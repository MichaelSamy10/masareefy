import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { createDefaultCategories, listCategories } from "@/lib/services/categories";
import { createWallet, listWallets } from "@/lib/services/wallets";

/** Postgres حقيقي جوه الذاكرة، بنفس الـ migrations بتاعة الموقع. */
export async function testDb(): Promise<Db> {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  return db;
}

let counter = 0;

/** مستخدم جديد معاه محفظتين: كاش فيها 1000 جنيه، وبنك فيها 5000. */
export async function testUser(db: Db) {
  const id = `user-${++counter}`;
  await db.insert(schema.user).values({ id, name: id, email: `${id}@example.com` });
  await createDefaultCategories(db, id);
  await createWallet(db, id, { name: "كاش", color: "green", openingBalance: 100_000 });
  await createWallet(db, id, { name: "بنك", color: "blue", openingBalance: 500_000 });
  const wallets = await listWallets(db, id);
  const categories = await listCategories(db, id);
  const walletId = (name: string) => wallets.find((w) => w.name === name)!.id;
  const categoryId = (name: string) => categories.find((c) => c.name === name)!.id;
  return {
    id,
    cash: walletId("كاش"),
    bank: walletId("بنك"),
    food: categoryId("أكل وشرب"),
    rent: categoryId("إيجار وسكن"),
    salary: categoryId("مرتب"),
    balance: async (id_: string) =>
      (await listWallets(db, id)).find((w) => w.id === id_)!.balance,
  };
}
