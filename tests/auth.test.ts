import { beforeAll, expect, it, vi } from "vitest";
import type { Db } from "@/lib/db";
import { today } from "@/lib/dates";
import { createRecurring, listPending, listRecurring, processDue } from "@/lib/services/recurring";
import { listCategories } from "@/lib/services/categories";
import { getOwner, OWNER_ID } from "@/lib/services/owner";
import { createTransaction, listTransactions } from "@/lib/services/transactions";
import { createWallet, listWallets } from "@/lib/services/wallets";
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
  vi.stubEnv("OWNER_EMAIL", "Me@example.com");
  vi.stubEnv("INVITE_ONLY", "");
  vi.stubEnv("ALLOWED_EMAILS", "");
});

it("creates accounts for any verified email, unless sign-in is by invitation, with default categories", async () => {
  const { getAuth } = await import("@/lib/auth");
  const { internalAdapter } = await getAuth().$context;
  const create = (email: string, emailVerified = true) =>
    internalAdapter
      .createUser({ name: "x", email, emailVerified }, { method: "oauth" })
      .catch(() => null);

  vi.stubEnv("INVITE_ONLY", "true");
  expect(await create("stranger@example.com")).toBeNull();
  vi.stubEnv("INVITE_ONLY", "");
  expect(await create("friend@example.com", false)).toBeNull();
  expect(await db.query.user.findMany()).toHaveLength(0);

  const friend = await create("friend@example.com");
  await internalAdapter.createSession(friend!.id);
  await internalAdapter.createSession(friend!.id);
  expect(await listCategories(db, friend!.id)).toHaveLength(16);
});

it("moves the shared account to the owner only, once, and keeps accounts apart", async () => {
  const { getAuth } = await import("@/lib/auth");
  const { internalAdapter } = await getAuth().$context;
  await getOwner(db);
  await createWallet(db, OWNER_ID, { name: "كاش", color: "green", openingBalance: 100_000 });
  const [{ id: walletId }] = await listWallets(db, OWNER_ID);
  const categoryId = (await listCategories(db, OWNER_ID)).find((c) => c.kind === "expense")!.id;
  const flow = { kind: "expense" as const, amount: 30_000, walletId, categoryId };
  await createTransaction(db, OWNER_ID, { ...flow, toWalletId: null, note: "", date: today() });
  const rule = { ...flow, name: "إيجار", dayOfMonth: 1, mode: "confirm" as const };
  await createRecurring(db, OWNER_ID, rule, "2026-01-01");
  await processDue(db, OWNER_ID, "2026-01-01");

  const signIn = async (email: string) => {
    const found = await internalAdapter.findUserByEmail(email);
    const user =
      found?.user ??
      (await internalAdapter.createUser({ name: "x", email, emailVerified: true }, { method: "oauth" }));
    await internalAdapter.createSession(user.id);
    return user.id;
  };
  const counts = async (id: string) =>
    Promise.all([
      listWallets(db, id),
      listTransactions(db, id, { month: today().slice(0, 7) }),
      listRecurring(db, id),
      listPending(db, id),
      listCategories(db, id),
    ]).then((lists) => lists.map((list) => list.length));

  const friend = await signIn("friend@example.com");
  expect(await counts(friend)).toEqual([0, 0, 0, 0, 16]);
  expect((await counts(OWNER_ID))[0]).toBe(1);

  const me = await signIn("me@example.com");
  await signIn("me@example.com");
  expect(await counts(me)).toEqual([1, 1, 1, 1, 16]);
  expect((await listWallets(db, me))[0].balance).toBe(70_000);
  expect(await counts(friend)).toEqual([0, 0, 0, 0, 16]);
  expect((await db.query.user.findMany()).map((u) => u.id)).not.toContain(OWNER_ID);
  // Knowing another account's ids is not enough to use them
  await expect(
    createTransaction(db, friend, { ...flow, toWalletId: null, note: "", date: today() }),
  ).rejects.toThrow();

  vi.stubEnv("INVITE_ONLY", "true");
  expect(await internalAdapter.createSession(friend).catch(() => null)).toBeNull();
});
