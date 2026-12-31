import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { Modal } from "@/components/modal";
import { PendingList } from "@/components/pending-list";
import { RecurringForm } from "@/components/recurring-form";
import { SignedAmount } from "@/components/signed-amount";
import { removeRecurring, toggleRecurring } from "@/lib/actions";
import { dueDate, formatShortDate, today } from "@/lib/dates";
import { listCategories } from "@/lib/services/categories";
import { listPending, listRecurring } from "@/lib/services/recurring";
import { listWallets } from "@/lib/services/wallets";
import { getContext } from "@/lib/session";

export const metadata: Metadata = { title: "العمليات الثابتة" };

export default async function RecurringPage() {
  const { db, userId } = await getContext();
  const [rules, pending, wallets, categories] = await Promise.all([
    listRecurring(db, userId),
    listPending(db, userId),
    listWallets(db, userId),
    listCategories(db, userId),
  ]);
  const form = { wallets, categories, today: today() };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">العمليات الثابتة</h1>
        {wallets.some((w) => !w.archived) && (
          <Modal trigger="ضيف عملية ثابتة" title="عملية ثابتة جديدة">
            <RecurringForm {...form} />
          </Modal>
        )}
      </div>
      <PendingList pending={pending} {...form} />
      {!rules.length ? (
        <p className="max-w-md text-muted">
          {wallets.some((w) => !w.archived)
            ? "ضيف المرتب أو الإيجار أو أي اشتراك بيتكرر كل شهر، واختار يومه."
            : "ضيف محفظة الأول من صفحة المحافظ، وبعدها تقدر تضيف المرتب أو الإيجار."}
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-2xl bg-surface px-4">
          {rules.map((rule) => {
            const category = categories.find((c) => c.id === rule.categoryId)!;
            const walletNames = [rule.walletId, ...rule.alsoWalletIds]
              .map((id) => wallets.find((w) => w.id === id)!.name)
              .join(" و");
            return (
              <li key={rule.id} className="flex flex-wrap items-center gap-x-3 py-3">
                <span aria-hidden className="text-2xl">
                  {category.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium wrap-anywhere">{rule.name}</p>
                  <p className="text-sm text-muted">
                    يوم {rule.dayOfMonth} كل شهر، {rule.kind === "income" ? "في" : "من"} {walletNames}،{" "}
                    {rule.mode === "auto" ? "بتتسجل لوحدها" : "بتستنى تأكيدك"}
                  </p>
                  <p className="text-sm text-muted">
                    {rule.active
                      ? `الميعاد الجاي ${formatShortDate(dueDate(rule.nextMonth, rule.dayOfMonth))}`
                      : "متوقفة"}
                  </p>
                </div>
                <SignedAmount kind={rule.kind} amount={rule.amount} />
                <div className="flex w-full justify-end">
                  <Modal trigger="تعديل" triggerClassName="btn-text" triggerLabel={`تعديل ${rule.name}`} title="تعديل العملية الثابتة">
                    <RecurringForm {...form} rule={rule} />
                  </Modal>
                  <ActionForm
                    action={toggleRecurring}
                    hidden={{ id: rule.id, active: String(!rule.active) }}
                    submit={rule.active ? "وقفها" : "شغلها"}
                    submitClassName="btn-text"
                  />
                  <Modal trigger="مسح" triggerClassName="btn-text text-danger" triggerLabel={`مسح ${rule.name}`} title={`مسح ${rule.name}`}>
                    <p className="mb-5">
                      مش هتتكرر تاني، ولو في ميعاد منها مستني تأكيدك هيتلغى. العمليات اللي اتسجلت قبل كده هتفضل.
                    </p>
                    <ActionForm action={removeRecurring} hidden={{ id: rule.id }} submit="امسح العملية الثابتة" />
                  </Modal>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
