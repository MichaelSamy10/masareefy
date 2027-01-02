import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { Filters } from "@/components/filters";
import { Modal } from "@/components/modal";
import { SignedAmount } from "@/components/signed-amount";
import { TransactionForm } from "@/components/transaction-form";
import { removeTransaction } from "@/lib/actions";
import { formatDate, monthOf, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { listCategories } from "@/lib/services/categories";
import { availableMonths } from "@/lib/services/reports";
import { listTransactions } from "@/lib/services/transactions";
import { listWallets } from "@/lib/services/wallets";
import { getContext } from "@/lib/session";
import type { TransactionView } from "@/lib/types";

export const metadata: Metadata = { title: "العمليات" };

export default async function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  const { db, userId } = await getContext();
  const query = await searchParams;
  const [months, wallets, categories] = await Promise.all([
    availableMonths(db, userId),
    listWallets(db, userId),
    listCategories(db, userId),
  ]);
  const month = months.find((m) => m === query.month) ?? monthOf(today());
  const walletId = wallets.find((w) => w.id === query.wallet)?.id;
  const categoryId = categories.find((c) => c.id === query.category)?.id;
  const transactions = await listTransactions(db, userId, { month, walletId, categoryId });

  const walletName = (id: string) => wallets.find((w) => w.id === id)!.name;
  const days = new Map<string, TransactionView[]>();
  for (const t of transactions) days.set(t.date, [...(days.get(t.date) ?? []), t]);

  return (
    <>
      <h1 className="text-3xl font-bold">العمليات</h1>
      <Filters
        month={month}
        months={months}
        params={{ wallet: walletId, category: categoryId }}
        selects={[
          {
            name: "wallet",
            label: "المحفظة",
            all: "كل المحافظ",
            options: wallets.map((w) => [w.id, w.name]),
          },
          {
            name: "category",
            label: "التصنيف",
            all: "كل التصنيفات",
            // A deleted category appears only while it is selected, as from a link in the summary
            options: categories
              .filter((c) => !c.archived || c.id === categoryId)
              .map((c) => [
                c.id,
                `${c.emoji} ${c.name}${c.kind === "income" ? " (دخل)" : ""}`,
              ]),
          },
        ]}
      />
      {!transactions.length && (
        <p className="text-muted">
          {walletId || categoryId
            ? "مفيش عمليات بالاختيارات دي. غير الشهر أو المحفظة أو التصنيف."
            : "مفيش عمليات في الشهر ده."}
        </p>
      )}
      {[...days].map(([date, items]) => (
        <section key={date} aria-label={formatDate(date)}>
          <h2 className="mb-2 font-sans font-medium text-muted">{formatDate(date)}</h2>
          <ul className="divide-y divide-line rounded-2xl bg-surface px-4">
            {items.map((t) => {
              const category = categories.find((c) => c.id === t.categoryId);
              const title = category?.name ?? (t.adjustment ? "تعديل رصيد" : "تحويل");
              return (
                <li key={t.id} className="flex flex-wrap items-center gap-x-3 py-3">
                  <span aria-hidden className="text-2xl">
                    {category?.emoji ?? (t.adjustment ? "⚖️" : "🔁")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{title}</p>
                    <p className="text-sm text-muted">
                      {t.toWalletId
                        ? `من ${walletName(t.walletId)} إلى ${walletName(t.toWalletId)}`
                        : [t.walletId, ...t.alsoWalletIds].map(walletName).join(" و")}
                      {category?.counted === false && "، مش محسوبة في المصاريف"}
                    </p>
                    {t.note && (
                      <p className="mt-0.5 text-sm wrap-anywhere whitespace-pre-line">{t.note}</p>
                    )}
                  </div>
                  <SignedAmount kind={t.kind} amount={t.amount} adjustment={t.adjustment} />
                  <div className="flex max-sm:w-full max-sm:justify-end">
                    {!t.adjustment && (
                      <Modal
                        trigger="تعديل"
                        triggerClassName="btn-text"
                        triggerLabel={`تعديل ${title} ${formatMoney(t.amount)}`}
                        title="تعديل العملية"
                      >
                        <TransactionForm
                          wallets={wallets}
                          categories={categories}
                          today={today()}
                          transaction={t}
                        />
                      </Modal>
                    )}
                    <Modal
                      trigger="مسح"
                      triggerClassName="btn-text text-danger"
                      triggerLabel={`مسح ${title} ${formatMoney(t.amount)}`}
                      title="مسح العملية"
                    >
                      <p className="mb-5">
                        هتتمسح {title} بمبلغ {formatMoney(t.amount)} والرصيد هيتعدل. مفيش رجوع بعد المسح.
                      </p>
                      <ActionForm action={removeTransaction} hidden={{ id: t.id }} submit="امسح العملية" />
                    </Modal>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
