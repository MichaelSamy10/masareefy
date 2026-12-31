"use client";

import { useState } from "react";
import { confirmOccurrence, skipOccurrence } from "@/lib/actions";
import { formatDate } from "@/lib/dates";
import { formatMoney, toInput } from "@/lib/money";
import type { CategoryView, PendingReason, PendingView, WalletView } from "@/lib/types";
import { ActionForm } from "./action-form";
import { AmountField, CategoryPicker, Field, WalletSelect } from "./fields";
import { Modal } from "./modal";

const REASONS: Record<PendingReason, string> = {
  confirm: "مستنية تأكيدك",
  insufficient: "الرصيد ما كانش كفاية",
  archived: "المحفظة أو التصنيف اتشال",
};

type Props = { wallets: WalletView[]; categories: CategoryView[]; today: string };

export function PendingList({ pending, ...props }: Props & { pending: PendingView[] }) {
  if (!pending.length) return null;
  return (
    <section aria-labelledby="pending-title" className="rounded-2xl bg-notice p-5">
      <h2 id="pending-title" className="text-lg font-semibold">
        عمليات مستنياك
      </h2>
      <ul className="mt-2 divide-y divide-field/40">
        {pending.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <div className="min-w-40 flex-1">
              <p className="font-medium">
                {item.recurring.name}{" "}
                <span className="num">{formatMoney(item.recurring.amount)}</span>
              </p>
              <p className="text-sm">
                {formatDate(item.dueDate)}، {REASONS[item.reason]}
              </p>
            </div>
            <Modal
              trigger={item.recurring.kind === "income" ? "أكد الاستلام" : "أكد الدفع"}
              title={`تأكيد ${item.recurring.name}`}
            >
              <ConfirmForm item={item} {...props} />
            </Modal>
            <Modal trigger="تخطي" triggerClassName="btn-text" title={`تخطي ${item.recurring.name}`}>
              <p className="mb-5">مش هتتسجل الشهر ده، والرصيد مش هيتغير. الشهور الجاية زي ما هي.</p>
              <ActionForm action={skipOccurrence} hidden={{ id: item.id }} submit="تخطي الشهر ده" />
            </Modal>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ConfirmForm({ item, wallets, categories, today }: Props & { item: PendingView }) {
  const usable = wallets.filter((w) => !w.archived);
  const { recurring } = item;
  const [walletId, setWalletId] = useState(
    usable.some((w) => w.id === recurring.walletId) ? recurring.walletId : "",
  );
  const wallet = usable.find((w) => w.id === walletId);
  return (
    <ActionForm
      action={confirmOccurrence}
      hidden={{ id: item.id }}
      submit={recurring.kind === "income" ? "أكد الاستلام" : "أكد الدفع"}
    >
      <AmountField defaultValue={toInput(recurring.amount)} />
      <WalletSelect
        label={recurring.kind === "income" ? "في محفظة" : "من محفظة"}
        wallets={usable}
        value={walletId}
        onChange={setWalletId}
      />
      {wallet && recurring.kind === "expense" && (
        <p className="-mt-2 text-sm text-muted">
          الرصيد المتاح <span className="num">{formatMoney(wallet.balance)}</span>
        </p>
      )}
      <CategoryPicker
        kind={recurring.kind}
        categories={categories.filter((c) => !c.archived)}
        selected={recurring.categoryId}
      />
      <Field label="التاريخ الفعلي">
        <input type="date" name="date" className="field" required max={today} defaultValue={today} />
      </Field>
      <Field label="ملاحظات (اختياري)">
        <textarea
          name="note"
          rows={2}
          maxLength={500}
          className="field py-2"
          defaultValue={recurring.name}
        />
      </Field>
    </ActionForm>
  );
}
