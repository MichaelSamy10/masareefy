import { beforeAll, expect, it, vi } from "vitest";
import type { Db } from "@/lib/db";
import { listCategories } from "@/lib/services/categories";
import { testDb } from "./helpers";

vi.mock("server-only", () => ({}));
let db: Db;
vi.mock("@/lib/db", () => ({ getDb: () => db }));

beforeAll(async () => {
  db = await testDb();
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-test-secret-test-secret");
  vi.stubEnv("GOOGLE_CLIENT_ID", "id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.stubEnv("ALLOWED_EMAILS", "friend@example.com");
});

it("creates accounts for verified, listed emails only, with default categories", async () => {
  const { getAuth } = await import("@/lib/auth");
  const { internalAdapter } = await getAuth().$context;
  const create = (email: string, emailVerified = true) =>
    internalAdapter
      .createUser({ name: "x", email, emailVerified }, { method: "oauth" })
      .catch(() => null);

  expect(await create("stranger@example.com")).toBeNull();
  expect(await create("friend@example.com", false)).toBeNull();
  expect(await db.query.user.findMany()).toHaveLength(0);

  const friend = await create("friend@example.com");
  expect(await listCategories(db, friend!.id)).toHaveLength(16);
});
