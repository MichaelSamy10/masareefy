"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAuth } from "./auth";
import { isDate } from "./dates";
import { AppError } from "./errors";
import { MAX_PIASTRES, parseMoney } from "./money";
import { WALLET_COLOR_KEYS } from "./palette";
import * as categories from "./services/categories";
import * as recurring from "./services/recurring";
import * as transactions from "./services/transactions";
import * as wallets from "./services/wallets";
import { getContext } from "./session";

export type ActionResult = { ok: true } | { ok: false; error: string };

// ---------- Input validation ----------

const money = (min: number, message: string) =>
  z.string().transform((value, ctx) => {
    const amount = parseMoney(value);
    if (amount === null || amount < min || amount > MAX_PIASTRES) {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    }
    return amount;
  });

const amount = money(1, "اكتب مبلغ صحيح أكبر من صفر، زي 150 أو 99.50.");
const name = z.string().trim().min(1, "اكتب الاسم.").max(40, "الاسم أطول من 40 حرف.");
const note = z.string().trim().max(500, "الملاحظة أطول من 500 حرف.").default("");
const date = z.string().refine(isDate, "اختار تاريخ صحيح.");
const id = z.uuid("حصلت مشكلة في البيانات. حدث الصفحة وجرب تاني.");
const walletId = z.uuid("اختار محفظة.");
const alsoWalletIds = z
  .string()
  .optional()
  .transform((value) => (value ? value.split(",") : []))
  .pipe(z.array(walletId).max(50));
const categoryId = z.uuid("اختار تصنيف.");
const optionalId = z.string().optional().transform((value) => value || null);
const flow = z.enum(["expense", "income"]);

const transactionSchema = z
  .object({
    kind: z.enum(["expense", "income", "transfer"]),
    amount,
    walletId,
    alsoWalletIds,
    toWalletId: optionalId.pipe(walletId.nullable()),
    categoryId: optionalId.pipe(categoryId.nullable()),
    note,
    date,
  })
  .refine((t) => t.kind === "transfer" || t.categoryId, "اختار تصنيف.")
  .refine((t) => t.kind !== "transfer" || t.toWalletId, "اختار المحفظة اللي هتستلم.");

const walletSchema = z.object({
  name,
  color: z.enum(WALLET_COLOR_KEYS),
  openingBalance: money(0, "اكتب رصيد صحيح، أو 0 لو المحفظة فاضية."),
});

const balanceSchema = z.object({
  balance: money(0, "اكتب الرصيد اللي معاك فعلًا، أو 0 لو المحفظة فاضية."),
  note,
});

const emoji = z
  .string()
  .trim()
  .refine(
    (value) =>
      /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(value) &&
      [...new Intl.Segmenter().segment(value)].length === 1,
    "اختار رمز emoji واحد.",
  );
const categorySchema = z
  .object({ kind: flow, name, emoji, counted: z.literal("on").optional() })
  // Only expense forms have the checkbox
  .transform((c) => ({ ...c, counted: c.kind === "income" || c.counted === "on" }));

const recurringSchema = z.object({
  kind: flow,
  name,
  amount,
  walletId,
  alsoWalletIds,
  categoryId,
  dayOfMonth: z.coerce.number().int().min(1).max(31),
  mode: z.enum(["auto", "confirm"]),
});

const confirmSchema = z.object({ amount, walletId, alsoWalletIds, categoryId, note, date });

// ---------- Actions ----------

type Context = Awaited<ReturnType<typeof getContext>>;

async function run(work: (context: Context) => Promise<unknown>): Promise<ActionResult> {
  const context = await getContext();
  try {
    await work(context);
  } catch (error) {
    if (error instanceof AppError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0].message };
    console.error(error);
    return { ok: false, error: "العملية ما اتحفظتش بسبب مشكلة في السيرفر. جرب تاني." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

const fields = (form: FormData) => Object.fromEntries(form);
const formId = (form: FormData) => {
  const value = form.get("id");
  return value ? id.parse(value) : null;
};

export async function saveTransaction(form: FormData) {
  return run(async ({ db, userId }) => {
    const input = transactionSchema.parse(fields(form));
    const existing = formId(form);
    if (existing) await transactions.updateTransaction(db, userId, existing, input);
    else await transactions.createTransaction(db, userId, input);
  });
}

export async function removeTransaction(form: FormData) {
  return run(({ db, userId }) =>
    transactions.deleteTransaction(db, userId, id.parse(form.get("id"))),
  );
}

export async function saveWallet(form: FormData) {
  return run(async ({ db, userId }) => {
    const input = walletSchema.parse(fields(form));
    const existing = formId(form);
    if (existing) await wallets.updateWallet(db, userId, existing, input);
    else await wallets.createWallet(db, userId, input);
  });
}

export async function adjustBalance(form: FormData) {
  return run(({ db, userId }) =>
    wallets.adjustBalance(db, userId, id.parse(form.get("id")), balanceSchema.parse(fields(form))),
  );
}

export async function archiveWallet(form: FormData) {
  return run(({ db, userId }) =>
    wallets.setWalletArchived(db, userId, id.parse(form.get("id")), true),
  );
}

export async function restoreWallet(form: FormData) {
  return run(({ db, userId }) =>
    wallets.setWalletArchived(db, userId, id.parse(form.get("id")), false),
  );
}

export async function setWalletInTotal(form: FormData) {
  return run(({ db, userId }) =>
    wallets.setWalletInTotal(
      db,
      userId,
      id.parse(form.get("id")),
      form.get("inTotal") === "true",
    ),
  );
}

export async function reorderWallets(ids: string[]) {
  return run(({ db, userId }) =>
    wallets.reorderWallets(db, userId, z.array(id).min(1).max(500).parse(ids)),
  );
}

export async function saveCategory(form: FormData) {
  return run(async ({ db, userId }) => {
    const input = categorySchema.parse(fields(form));
    const existing = formId(form);
    if (existing) {
      await categories.updateCategory(db, userId, existing, {
        name: input.name,
        emoji: input.emoji,
        counted: input.counted,
      });
    } else {
      await categories.createCategory(db, userId, input);
    }
  });
}

export async function removeCategory(form: FormData) {
  return run(({ db, userId }) =>
    categories.archiveCategory(db, userId, id.parse(form.get("id"))),
  );
}

export async function saveRecurring(form: FormData) {
  return run(async ({ db, userId }) => {
    const input = recurringSchema.parse(fields(form));
    const existing = formId(form);
    if (existing) await recurring.updateRecurring(db, userId, existing, input);
    else await recurring.createRecurring(db, userId, input);
  });
}

export async function toggleRecurring(form: FormData) {
  return run(({ db, userId }) =>
    recurring.setRecurringActive(
      db,
      userId,
      id.parse(form.get("id")),
      form.get("active") === "true",
    ),
  );
}

export async function removeRecurring(form: FormData) {
  return run(({ db, userId }) =>
    recurring.deleteRecurring(db, userId, id.parse(form.get("id"))),
  );
}

export async function confirmOccurrence(form: FormData) {
  return run(({ db, userId }) =>
    recurring.confirmPending(
      db,
      userId,
      id.parse(form.get("id")),
      confirmSchema.parse(fields(form)),
    ),
  );
}

export async function skipOccurrence(form: FormData) {
  return run(({ db, userId }) => recurring.skipPending(db, userId, id.parse(form.get("id"))));
}

// ---------- Sign in and out ----------

export async function signInWithGoogle() {
  const { url } = await getAuth().api.signInSocial({
    body: { provider: "google", callbackURL: "/", errorCallbackURL: "/login" },
    headers: await headers(),
  });
  if (!url) throw new Error("Google sign-in returned no URL");
  redirect(url);
}

export async function signOut() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/login");
}
