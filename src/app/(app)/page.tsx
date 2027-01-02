import { CategoryChart, EmptyCategoryChart } from "@/components/category-chart";
import { Filters } from "@/components/filters";
import { Modal } from "@/components/modal";
import { PendingList } from "@/components/pending-list";
import { TotalBalance } from "@/components/total-balance";
import { WalletForm } from "@/components/wallet-form";
import { WalletNote } from "@/components/wallet-note";
import { formatMonth, isMonth, monthOf, today } from "@/lib/dates";
import { formatNumber } from "@/lib/money";
import { listCategories } from "@/lib/services/categories";
import { listPending } from "@/lib/services/recurring";
import { availableMonths, monthlySpending } from "@/lib/services/reports";
import { listWallets } from "@/lib/services/wallets";
import { getContext } from "@/lib/session";

export default async function SummaryPage({ searchParams }: PageProps<"/">) {
  const { db, userId } = await getContext();
  const requested = (await searchParams).month;
  const current = monthOf(today());
  const month = isMonth(requested) && requested <= current ? requested : current;
  const [months, wallets, categories, pending, report] = await Promise.all([
    availableMonths(db, userId, month),
    listWallets(db, userId),
    listCategories(db, userId),
    listPending(db, userId),
    monthlySpending(db, userId, month),
  ]);

  if (!wallets.length) {
    return (
      <section className="max-w-md space-y-4 py-10">
        <h1 className="text-3xl font-bold">ابدأ بأول محفظة</h1>
        <p className="text-muted">
          المحفظة أي مكان فيه فلوسك: الكاش، الحساب الجاري، أو محفظة الموبايل. بعدها تقدر تسجل مصاريفك.
        </p>
        <Modal trigger="ضيف محفظة" title="محفظة جديدة">
          <WalletForm />
        </Modal>
      </section>
    );
  }

  const shown = wallets.filter((w) => !w.archived || report.byWallet[w.id]);

  return (
    <>
      <PendingList pending={pending} wallets={wallets} categories={categories} today={today()} />

      <section className="flex flex-wrap items-end justify-between gap-4">
        <h1>
          <span className="block font-sans text-lg font-normal text-muted">
            صرفت في {formatMonth(month)}
          </span>
          <span className="num text-5xl font-bold sm:text-6xl">{formatNumber(report.total)}</span>{" "}
          <span className="text-xl font-normal text-muted">جنيه</span>
        </h1>
        <Filters month={month} months={months} />
      </section>

      <section aria-labelledby="ranking-title" className="rounded-2xl bg-surface p-5 sm:p-6">
        <h2 id="ranking-title" className="text-lg font-semibold">
          مصاريفك حسب التصنيف
        </h2>
        {report.byCategory.length ? (
          <CategoryChart
            month={month}
            rows={report.byCategory.map(({ categoryId, amount }) => {
              const { id, emoji, name } = categories.find((c) => c.id === categoryId)!;
              return { id, emoji, name, amount };
            })}
          />
        ) : (
          <EmptyCategoryChart>
            {Object.keys(report.byWallet).length
              ? "مصاريف الشهر ده كلها من محافظ مؤرشفة أو مش محسوبة في الإجمالي."
              : `مفيش مصاريف محسوبة في ${formatMonth(month)}. أول ما تسجل مصروف، الدايرة هتتقسم على تصنيفاتك وتوريك فلوسك راحت فين.`}
          </EmptyCategoryChart>
        )}
      </section>

      <section aria-labelledby="wallets-title">
        <h2 id="wallets-title" className="text-lg font-semibold">
          المحافظ
        </h2>
        <div className="mt-2 mb-4">
          <TotalBalance wallets={wallets} />
        </div>
        <p className="mb-3 text-muted">الرصيد الحالي، واللي اتصرف من كل محفظة في {formatMonth(month)}.</p>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((wallet) => (
            <WalletNote key={wallet.id} wallet={wallet} spent={report.byWallet[wallet.id] ?? 0} />
          ))}
        </div>
      </section>
    </>
  );
}
