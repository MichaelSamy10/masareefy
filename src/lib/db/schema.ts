import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
/** All amounts are whole piastres, so there are no rounding errors. */
const piastres = (name: string) => bigint(name, { mode: "number" });

// ---------- Sign-in tables (the shape Better Auth expects) ----------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

const userId = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: userId(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: userId(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ---------- App tables ----------

/** Transaction kinds. Categories and recurring items use flow_kind, which has no transfer. */
export const transactionKind = pgEnum("transaction_kind", ["expense", "income", "transfer"]);
export const flowKind = pgEnum("flow_kind", ["expense", "income"]);
export const recurringMode = pgEnum("recurring_mode", ["auto", "confirm"]);
export const occurrenceStatus = pgEnum("occurrence_status", ["pending", "done", "skipped"]);
/** Why a recurring item is waiting for the user. */
export const pendingReason = pgEnum("pending_reason", ["confirm", "insufficient", "archived"]);

export const wallet = pgTable(
  "wallet",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    name: text("name").notNull(),
    color: text("color").notNull(),
    openingBalance: piastres("opening_balance").notNull().default(0),
    /** Whether the balance counts in the total of all wallets. */
    inTotal: boolean("in_total").notNull().default(true),
    /** Place in the order the user chose, lowest first. */
    position: integer("position").notNull().default(0),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("wallet_user_idx").on(t.userId),
    check("wallet_opening_not_negative", sql`${t.openingBalance} >= 0`),
  ],
);

export const category = pgTable(
  "category",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    kind: flowKind("kind").notNull(),
    name: text("name").notNull(),
    emoji: text("emoji").notNull(),
    /** Not used. Left in place because dropping it would break the version running during a deploy. */
    counted: boolean("counted").notNull().default(true),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("category_user_kind_name_idx").on(t.userId, t.kind, t.name)],
);

export const transaction = pgTable(
  "transaction",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    kind: transactionKind("kind").notNull(),
    /**
     * A correction of the wallet's balance. The kind only gives its direction: it has no category
     * and is never counted as income or spending.
     */
    adjustment: boolean("adjustment").notNull().default(false),
    amount: piastres("amount").notNull(),
    walletId: uuid("wallet_id")
      .notNull()
      .references(() => wallet.id),
    /**
     * Other wallets that hold the same money, such as an envelope inside a savings account.
     * Their balances move by the full amount too, but it is still a single expense or income.
     */
    alsoWalletIds: uuid("also_wallet_ids").array().notNull().default([]),
    /** The wallet that receives the money. Transfers only. */
    toWalletId: uuid("to_wallet_id").references(() => wallet.id),
    categoryId: uuid("category_id").references(() => category.id),
    note: text("note").notNull().default(""),
    date: date("date", { mode: "string" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("transaction_user_date_idx").on(t.userId, t.date),
    index("transaction_wallet_idx").on(t.walletId),
    index("transaction_to_wallet_idx").on(t.toWalletId),
    check("transaction_amount_positive", sql`${t.amount} > 0`),
    check(
      "transaction_shape",
      sql`(${t.kind} = 'transfer' and ${t.toWalletId} is not null and ${t.toWalletId} <> ${t.walletId} and ${t.categoryId} is null and not ${t.adjustment})
        or (${t.kind} <> 'transfer' and ${t.toWalletId} is null and (${t.categoryId} is null) = ${t.adjustment})`,
    ),
  ],
);

export const recurring = pgTable(
  "recurring",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    kind: flowKind("kind").notNull(),
    name: text("name").notNull(),
    amount: piastres("amount").notNull(),
    walletId: uuid("wallet_id")
      .notNull()
      .references(() => wallet.id),
    /** Same meaning as in transaction. */
    alsoWalletIds: uuid("also_wallet_ids").array().notNull().default([]),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => category.id),
    dayOfMonth: integer("day_of_month").notNull(),
    mode: recurringMode("mode").notNull(),
    active: boolean("active").notNull().default(true),
    /** First month not processed yet, as YYYY-MM. */
    nextMonth: text("next_month").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("recurring_user_idx").on(t.userId),
    check("recurring_amount_positive", sql`${t.amount} > 0`),
    check("recurring_day_range", sql`${t.dayOfMonth} between 1 and 31`),
  ],
);

/** One due date of a recurring item. The unique index stops a month being recorded twice. */
export const occurrence = pgTable(
  "occurrence",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    recurringId: uuid("recurring_id")
      .notNull()
      .references(() => recurring.id, { onDelete: "cascade" }),
    month: text("month").notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    status: occurrenceStatus("status").notNull(),
    reason: pendingReason("reason"),
    transactionId: uuid("transaction_id").references(() => transaction.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("occurrence_recurring_month_idx").on(t.recurringId, t.month),
    index("occurrence_user_status_idx").on(t.userId, t.status),
  ],
);
