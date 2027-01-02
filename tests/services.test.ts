import { beforeAll, describe, expect, it } from "vitest";
import { addMonths, monthOf, today } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { archiveCategory, createCategory, listCategories, updateCategory } from "@/lib/services/categories";
import {
  confirmPending,
  createRecurring,
  deleteRecurring,
  listPending,
  listRecurring,
  processDue,
  setRecurringActive,
  skipPending,
  updateRecurring,
} from "@/lib/services/recurring";
import { availableMonths, monthlySpending } from "@/lib/services/reports";
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction,
  type TransactionInput,
} from "@/lib/services/transactions";
import { adjustBalance, createWallet, listWallets, reorderWallets, setWalletArchived, setWalletInTotal, updateWallet } from "@/lib/services/wallets";
import { totalBalance } from "@/lib/total";
import { testDb, testUser } from "./helpers";

let db: Db;
beforeAll(async () => {
  db = await testDb();
});

type User = Awaited<ReturnType<typeof testUser>>;
const month = monthOf(today());

const expense = (u: User, amount: number, extra: Partial<TransactionInput> = {}) => ({
  kind: "expense" as const,
  amount,
  walletId: u.cash,
  toWalletId: null,
  categoryId: u.food,
  note: "",
  date: today(),
  ...extra,
});

describe("transactions", () => {
  it("moves balances for expense, income and transfer", async () => {
    const u = await testUser(db);
    await createTransaction(db, u.id, expense(u, 30_000));
    await createTransaction(db, u.id, expense(u, 5_000, { kind: "income", categoryId: u.salary }));
    await createTransaction(
      db,
      u.id,
      expense(u, 100_000, { kind: "transfer", walletId: u.bank, toWalletId: u.cash }),
    );
    expect(await u.balance(u.cash)).toBe(175_000);
    expect(await u.balance(u.bank)).toBe(400_000);
  });

  it("blocks spending more than the balance but allows spending all of it", async () => {
    const u = await testUser(db);
    await expect(createTransaction(db, u.id, expense(u, 100_001))).rejects.toThrow("مش كفاية");
    expect(await listTransactions(db, u.id, { month })).toHaveLength(0);
    await createTransaction(db, u.id, expense(u, 100_000));
    expect(await u.balance(u.cash)).toBe(0);
  });

  it("blocks edits and deletes that would leave a negative balance", async () => {
    const u = await testUser(db);
    const income = await createTransaction(
      db,
      u.id,
      expense(u, 50_000, { kind: "income", categoryId: u.salary }),
    );
    const spent = await createTransaction(db, u.id, expense(u, 120_000));
    await expect(deleteTransaction(db, u.id, income)).rejects.toThrow("مش كفاية");
    await expect(updateTransaction(db, u.id, spent, expense(u, 150_001))).rejects.toThrow("مش كفاية");
    await expect(
      updateWallet(db, u.id, u.cash, { name: "كاش", color: "green", openingBalance: 0 }),
    ).rejects.toThrow("مش كفاية");
    await updateTransaction(db, u.id, spent, expense(u, 120_000, { walletId: u.bank }));
    expect(await u.balance(u.cash)).toBe(150_000);
    expect(await u.balance(u.bank)).toBe(380_000);
  });

  it("rejects future dates and same-wallet transfers", async () => {
    const u = await testUser(db);
    await expect(
      createTransaction(db, u.id, expense(u, 100, { date: "2999-01-01" })),
    ).rejects.toThrow("النهارده");
    await expect(
      createTransaction(db, u.id, expense(u, 100, { kind: "transfer", toWalletId: u.cash })),
    ).rejects.toThrow("مختلفتين");
  });

  it("keeps users apart", async () => {
    const [a, b] = [await testUser(db), await testUser(db)];
    const id = await createTransaction(db, a.id, expense(a, 100));
    await expect(createTransaction(db, b.id, expense(a, 100))).rejects.toThrow();
    await expect(
      createTransaction(db, b.id, expense(b, 100, { categoryId: a.food })),
    ).rejects.toThrow("تصنيف");
    await expect(deleteTransaction(db, b.id, id)).rejects.toThrow("مش موجودة");
    await expect(updateTransaction(db, b.id, id, expense(b, 5))).rejects.toThrow("مش موجودة");
    expect(await listTransactions(db, b.id, { month })).toHaveLength(0);
  });
});

describe("reports", () => {
  it("ranks categories, splits wallets, and ignores income and transfers", async () => {
    const u = await testUser(db);
    const lastMonth = `${addMonths(month, -2)}-10`;
    await createTransaction(db, u.id, expense(u, 10_000));
    await createTransaction(db, u.id, expense(u, 5_000));
    await createTransaction(db, u.id, expense(u, 200_000, { walletId: u.bank, categoryId: u.rent }));
    await createTransaction(db, u.id, expense(u, 7_000, { date: lastMonth }));
    await createTransaction(db, u.id, expense(u, 9_000, { kind: "income", categoryId: u.salary }));
    await createTransaction(db, u.id, expense(u, 9_000, { kind: "transfer", toWalletId: u.bank }));

    const report = await monthlySpending(db, u.id, month);
    expect(report.total).toBe(215_000);
    expect(report.byCategory).toEqual([
      { categoryId: u.rent, amount: 200_000 },
      { categoryId: u.food, amount: 15_000 },
    ]);
    expect(report.byWallet).toEqual({ [u.cash]: 15_000, [u.bank]: 200_000 });
    expect((await monthlySpending(db, u.id, addMonths(month, -2))).total).toBe(7_000);
    expect(await availableMonths(db, u.id)).toEqual([
      month,
      addMonths(month, -1),
      addMonths(month, -2),
    ]);
  });
});

describe("total balance", () => {
  it("counts active wallets that are switched on, for the owner only", async () => {
    const [u, other] = [await testUser(db), await testUser(db)];
    const total = async () => totalBalance(await listWallets(db, u.id));
    expect(await total()).toBe(600_000);
    await setWalletInTotal(db, u.id, u.bank, false);
    expect(await total()).toBe(100_000);
    await expect(setWalletInTotal(db, other.id, u.bank, true)).rejects.toThrow("مش موجودة");
    await setWalletInTotal(db, u.id, u.bank, true);
    await setWalletArchived(db, u.id, u.cash, true);
    expect(await total()).toBe(500_000);
  });
});

describe("spending from a wallet left out of the total", () => {
  it("is left out of the month and the ranking, and still shows on the wallet", async () => {
    const u = await testUser(db);
    await createTransaction(db, u.id, expense(u, 10_000));
    await createTransaction(db, u.id, expense(u, 40_000, { walletId: u.bank, categoryId: u.rent }));
    await setWalletInTotal(db, u.id, u.bank, false);
    const report = await monthlySpending(db, u.id, month);
    expect(report.total).toBe(10_000);
    expect(report.byCategory).toEqual([{ categoryId: u.food, amount: 10_000 }]);
    expect(report.byWallet).toEqual({ [u.cash]: 10_000, [u.bank]: 40_000 });
    await setWalletInTotal(db, u.id, u.bank, true);
    expect((await monthlySpending(db, u.id, month)).total).toBe(50_000);
  });
});

describe("what counts as monthly spending", () => {
  it("ignores transfers, whichever wallets are open", async () => {
    const u = await testUser(db);
    await setWalletInTotal(db, u.id, u.bank, false);
    const transfer = { kind: "transfer" as const, categoryId: null };
    await createTransaction(db, u.id, expense(u, 5_000, { ...transfer, toWalletId: u.bank }));
    await createTransaction(
      db,
      u.id,
      expense(u, 7_000, { ...transfer, walletId: u.bank, toWalletId: u.cash }),
    );
    expect(await monthlySpending(db, u.id, month)).toEqual({ total: 0, byCategory: [], byWallet: {} });
  });

  it("ignores spending from archived wallets until they are restored", async () => {
    const u = await testUser(db);
    await createTransaction(db, u.id, expense(u, 10_000));
    await createTransaction(db, u.id, expense(u, 40_000, { walletId: u.bank }));
    await setWalletArchived(db, u.id, u.bank, true);
    expect((await monthlySpending(db, u.id, month)).total).toBe(10_000);
    await setWalletArchived(db, u.id, u.bank, false);
    expect((await monthlySpending(db, u.id, month)).total).toBe(50_000);
  });
});

describe("the same money in two wallets", () => {
  it("moves both balances and counts as one expense, through edits and deletion", async () => {
    const u = await testUser(db);
    await setWalletInTotal(db, u.id, u.cash, false);
    const both = expense(u, 30_000, { alsoWalletIds: [u.bank, u.bank, u.cash] });
    const id = await createTransaction(db, u.id, both);
    expect([await u.balance(u.cash), await u.balance(u.bank)]).toEqual([70_000, 470_000]);
    const report = await monthlySpending(db, u.id, month);
    expect(report.total).toBe(30_000);
    expect(report.byWallet).toEqual({ [u.cash]: 30_000, [u.bank]: 30_000 });
    expect(await listTransactions(db, u.id, { month, walletId: u.bank })).toHaveLength(1);
    expect(await listTransactions(db, u.id, { month, walletId: u.cash })).toHaveLength(1);

    // The smaller wallet is the limit
    await expect(updateTransaction(db, u.id, id, { ...both, amount: 100_001 })).rejects.toThrow("كاش");
    await updateTransaction(db, u.id, id, expense(u, 30_000, { walletId: u.bank }));
    expect([await u.balance(u.cash), await u.balance(u.bank)]).toEqual([100_000, 470_000]);
    await updateTransaction(db, u.id, id, both);
    await deleteTransaction(db, u.id, id);
    expect([await u.balance(u.cash), await u.balance(u.bank)]).toEqual([100_000, 500_000]);

    await setWalletInTotal(db, u.id, u.bank, false);
    await createTransaction(db, u.id, both);
    expect((await monthlySpending(db, u.id, month)).total).toBe(0);
  });

  it("works for recurring items, and rejects other users' wallets", async () => {
    const [u, other] = [await testUser(db), await testUser(db)];
    const rule = {
      kind: "expense" as const,
      name: "عشور",
      amount: 60_000,
      walletId: u.cash,
      alsoWalletIds: [u.bank],
      categoryId: u.food,
      dayOfMonth: 1,
      mode: "auto" as const,
    };
    await createRecurring(db, u.id, rule, "2026-01-01");
    await processDue(db, u.id, "2026-01-01");
    expect([await u.balance(u.cash), await u.balance(u.bank)]).toEqual([40_000, 440_000]);
    // The second month does not fit in the smaller wallet, so neither wallet moves
    await processDue(db, u.id, "2026-02-01");
    expect([await u.balance(u.cash), await u.balance(u.bank)]).toEqual([40_000, 440_000]);
    expect((await listPending(db, u.id))[0].reason).toBe("insufficient");
    await expect(
      createRecurring(db, u.id, { ...rule, alsoWalletIds: [other.bank] }),
    ).rejects.toThrow("مش موجودة");
    await expect(
      createTransaction(db, u.id, expense(u, 1, { alsoWalletIds: [other.bank] })),
    ).rejects.toThrow("مش موجودة");
  });
});

describe("category left out of spending", () => {
  it("takes the money from the wallet without counting it, until turned back on", async () => {
    const [u, other] = [await testUser(db), await testUser(db)];
    const food = { name: "أكل وشرب", emoji: "🍽️" };
    await createTransaction(db, u.id, expense(u, 20_000));
    await updateCategory(db, u.id, u.food, { ...food, counted: false });
    expect(await monthlySpending(db, u.id, month)).toEqual({ total: 0, byCategory: [], byWallet: {} });
    expect(await u.balance(u.cash)).toBe(80_000);
    expect(await listTransactions(db, u.id, { month })).toHaveLength(1);
    await expect(
      updateCategory(db, other.id, u.food, { ...food, counted: true }),
    ).rejects.toThrow("مش موجود");

    await updateCategory(db, u.id, u.food, { ...food, counted: true });
    expect((await monthlySpending(db, u.id, month)).total).toBe(20_000);
  });
});

describe("balance correction", () => {
  it("sets the balance both ways without counting as income or spending", async () => {
    const [u, other] = [await testUser(db), await testUser(db)];
    await adjustBalance(db, u.id, u.cash, { balance: 130_000, note: "منسية" });
    await adjustBalance(db, u.id, u.bank, { balance: 450_000, note: "" });
    expect([await u.balance(u.cash), await u.balance(u.bank)]).toEqual([130_000, 450_000]);
    expect(await monthlySpending(db, u.id, month)).toEqual({ total: 0, byCategory: [], byWallet: {} });

    const rows = await listTransactions(db, u.id, { month, walletId: u.cash });
    expect(rows).toMatchObject([
      { kind: "income", adjustment: true, amount: 30_000, categoryId: null, note: "منسية" },
    ]);
    await expect(updateTransaction(db, u.id, rows[0].id, expense(u, 1))).rejects.toThrow("امسحه");
    await expect(adjustBalance(db, u.id, u.cash, { balance: 130_000, note: "" })).rejects.toThrow("مفيش فرق");
    await expect(adjustBalance(db, u.id, other.cash, { balance: 1, note: "" })).rejects.toThrow("مش موجودة");

    await deleteTransaction(db, u.id, rows[0].id);
    expect(await u.balance(u.cash)).toBe(100_000);
    await setWalletArchived(db, u.id, u.cash, true);
    await expect(adjustBalance(db, u.id, u.cash, { balance: 1, note: "" })).rejects.toThrow("مؤرشفة");
  });
});

describe("wallet order", () => {
  it("saves the order, adds new wallets last, and rejects other users' wallets", async () => {
    const [u, other] = [await testUser(db), await testUser(db)];
    const names = async () => (await listWallets(db, u.id)).map((w) => w.name);
    expect(await names()).toEqual(["كاش", "بنك"]);
    await reorderWallets(db, u.id, [u.bank, u.cash]);
    await createWallet(db, u.id, { name: "موبايل", color: "pink", openingBalance: 0 });
    expect(await names()).toEqual(["بنك", "كاش", "موبايل"]);
    await reorderWallets(db, u.id, [u.cash]);
    expect(await names()).toEqual(["كاش", "بنك", "موبايل"]);
    await expect(reorderWallets(db, u.id, [other.cash, u.cash])).rejects.toThrow("اتغيرت");
    await expect(reorderWallets(db, u.id, [u.cash, u.cash])).rejects.toThrow("اتغيرت");
  });
});

describe("archiving", () => {
  it("keeps the history of an archived wallet and blocks new transactions on it", async () => {
    const u = await testUser(db);
    const id = await createTransaction(db, u.id, expense(u, 10_000));
    await setWalletArchived(db, u.id, u.cash, true);
    expect((await monthlySpending(db, u.id, month)).byWallet[u.cash]).toBe(10_000);
    await expect(createTransaction(db, u.id, expense(u, 100))).rejects.toThrow("مؤرشفة");
    await updateTransaction(db, u.id, id, expense(u, 12_000));
    await setWalletArchived(db, u.id, u.cash, false);
    await createTransaction(db, u.id, expense(u, 100));
  });

  it("brings back a deleted category instead of duplicating it", async () => {
    const u = await testUser(db);
    await archiveCategory(db, u.id, u.food);
    await expect(createTransaction(db, u.id, expense(u, 100))).rejects.toThrow("محذوف");
    await createCategory(db, u.id, { kind: "expense", name: "أكل وشرب", emoji: "🍕" });
    const food = (await listCategories(db, u.id)).filter((c) => c.name === "أكل وشرب");
    expect(food).toMatchObject([{ id: u.food, emoji: "🍕", archived: false }]);
    await expect(
      createCategory(db, u.id, { kind: "expense", name: "أكل وشرب", emoji: "🍕" }),
    ).rejects.toThrow("بنفس الاسم");
  });
});

describe("recurring", () => {
  const rent = (u: User, extra = {}) => ({
    kind: "expense" as const,
    name: "إيجار",
    amount: 80_000,
    walletId: u.cash,
    categoryId: u.rent,
    dayOfMonth: 31,
    mode: "auto" as const,
    ...extra,
  });

  it("records each due month once, on the last day of short months", async () => {
    const u = await testUser(db);
    await createRecurring(db, u.id, rent(u, { amount: 1_000 }), "2026-01-15");
    await processDue(db, u.id, "2026-01-30");
    expect(await u.balance(u.cash)).toBe(100_000);
    await processDue(db, u.id, "2026-03-31");
    await processDue(db, u.id, "2026-03-31");
    expect(await u.balance(u.cash)).toBe(97_000);
    const february = await listTransactions(db, u.id, { month: "2026-02" });
    expect(february).toMatchObject([{ date: "2026-02-28", note: "إيجار" }]);
  });

  it("does not double-record when two pages load together", async () => {
    const u = await testUser(db);
    await createRecurring(db, u.id, rent(u, { dayOfMonth: 1, amount: 1_000 }), "2026-01-01");
    await Promise.all([
      processDue(db, u.id, "2026-01-02"),
      processDue(db, u.id, "2026-01-02"),
    ]);
    expect(await u.balance(u.cash)).toBe(99_000);
  });

  it("holds an automatic expense when the balance is short", async () => {
    const u = await testUser(db);
    await createRecurring(db, u.id, rent(u, { amount: 150_000 }), "2026-01-15");
    await processDue(db, u.id, "2026-02-01");
    expect(await u.balance(u.cash)).toBe(100_000);
    const [pending] = await listPending(db, u.id);
    expect(pending).toMatchObject({ reason: "insufficient", dueDate: "2026-01-31" });

    const confirm = { amount: 150_000, categoryId: u.rent, note: "", date: "2026-02-01" };
    await expect(
      confirmPending(db, u.id, pending.id, { ...confirm, walletId: u.cash }),
    ).rejects.toThrow("مش كفاية");
    expect(await listPending(db, u.id)).toHaveLength(1);
    await confirmPending(db, u.id, pending.id, { ...confirm, walletId: u.bank });
    await expect(
      confirmPending(db, u.id, pending.id, { ...confirm, walletId: u.bank }),
    ).rejects.toThrow("قبل كده");
    expect(await u.balance(u.bank)).toBe(350_000);
    expect(await listPending(db, u.id)).toHaveLength(0);
  });

  it("counts a salary before rent due the same day", async () => {
    const u = await testUser(db);
    await createRecurring(db, u.id, rent(u, { amount: 150_000, dayOfMonth: 1 }), "2026-01-01");
    await createRecurring(
      db,
      u.id,
      rent(u, { kind: "income", name: "مرتب", categoryId: u.salary, dayOfMonth: 1 }),
      "2026-01-01",
    );
    await processDue(db, u.id, "2026-01-01");
    expect(await listPending(db, u.id)).toHaveLength(0);
    expect(await u.balance(u.cash)).toBe(30_000);
  });

  it("waits for confirmation, can be skipped, and holds on an archived wallet", async () => {
    const u = await testUser(db);
    await createRecurring(db, u.id, rent(u, { mode: "confirm", dayOfMonth: 5 }), "2026-01-01");
    await processDue(db, u.id, "2026-01-05");
    const [pending] = await listPending(db, u.id);
    expect(pending.reason).toBe("confirm");
    await skipPending(db, u.id, pending.id);
    await processDue(db, u.id, "2026-01-06");
    expect(await listPending(db, u.id)).toHaveLength(0);

    const [rule] = await listRecurring(db, u.id);
    await updateRecurring(db, u.id, rule.id, rent(u, { dayOfMonth: 5 }), "2026-01-06");
    await setWalletArchived(db, u.id, u.cash, true);
    await processDue(db, u.id, "2026-02-05");
    expect(await listPending(db, u.id)).toMatchObject([{ reason: "archived" }]);
  });

  it("does not repeat a month when the day changes, nor back-fill paused months", async () => {
    const u = await testUser(db);
    await createRecurring(db, u.id, rent(u, { amount: 1_000, dayOfMonth: 5 }), "2026-01-01");
    await processDue(db, u.id, "2026-01-05");
    const [rule] = await listRecurring(db, u.id);
    await updateRecurring(db, u.id, rule.id, rent(u, { amount: 1_000, dayOfMonth: 20 }), "2026-01-06");
    await processDue(db, u.id, "2026-01-25");
    expect(await u.balance(u.cash)).toBe(99_000);

    await setRecurringActive(db, u.id, rule.id, false, "2026-01-26");
    await processDue(db, u.id, "2026-04-25");
    await setRecurringActive(db, u.id, rule.id, true, "2026-04-25");
    await processDue(db, u.id, "2026-04-26");
    expect(await u.balance(u.cash)).toBe(99_000);
    await processDue(db, u.id, "2026-05-20");
    expect(await u.balance(u.cash)).toBe(98_000);

    await deleteRecurring(db, u.id, rule.id);
    expect(await u.balance(u.cash)).toBe(98_000);
  });
});
