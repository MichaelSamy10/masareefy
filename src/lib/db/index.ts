import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema";

/** Broad type: accepts the normal connection, a transaction, and the test database. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const globalForDb = globalThis as unknown as { masareefyDb?: Db };

/** Connects on first use, so the build does not need DATABASE_URL. */
export function getDb(): Db {
  if (!globalForDb.masareefyDb) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    globalForDb.masareefyDb = drizzle(new Pool({ connectionString, max: 5 }), { schema });
  }
  return globalForDb.masareefyDb;
}
