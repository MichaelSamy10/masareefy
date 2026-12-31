"use client";

import { useState } from "react";
import { saveTransaction } from "@/lib/actions";
import { formatMoney, toInput } from "@/lib/money";
import type { CategoryView, TransactionKind, TransactionView, WalletView } from "@/lib/types";
import { ActionForm } from "./action-form";
import { AmountField, CategoryPicker, Field, Segmented, WalletPicker, WalletSelect } from "./fields";

const KINDS: [TransactionKind, string][] = [
  ["expense", "مصروف"],
  ["income", "دخل"],
  ["transfer", "تحويل"],
];

export function TransactionForm({ wallets, categories, today, transaction }: {
  wallets: WalletView[];
  categories: CategoryView[];
  today: string;
  transaction?: TransactionView;
}) {
  const usable = wallets.filter(
    (w) =>
      !w.archived ||
      w.id === transaction?.toWalletId ||
      (transaction && [transaction.walletId, ...transaction.alsoWalletIds].includes(w.id)),
  );
  const [kind, setKind] = useState<TransactionKind>(transaction?.kind ?? "expense");
  const [walletIds, setWalletIds] = useState(
    transaction
      ? [transaction.walletId, ...transaction.alsoWalletIds]
      : usable.length === 1
        ? [usable[0].id]
        : [],
  );
  const from = walletIds[0] ?? "";
  const [to, setTo] = useState(transaction?.toWalletId ?? "");
  const selected = usable.find((w) => w.id === from);

  return (
    <ActionForm
      action={saveTransaction}
      submit={transaction ? "احفظ التعديل" : "سجل العملية"}
      hidden={transaction && { id: transaction.id }}
    >
      <Segmented name="kind" legend="نوع العملية" options={KINDS} value={kind} onChange={setKind} />
      <AmountField autoFocus defaultValue={transaction && toInput(transaction.amount)} />
      {kind === "transfer" ? (
        <>
          <WalletSelect
            label="حول من"
            wallets={usable}
            value={from}
            onChange={(id) => {
              setWalletIds([id]);
              if (id === to) setTo("");
            }}
          />
          {selected && !transaction && (
            <p className="-mt-2 text-sm text-muted">
              الرصيد المتاح <span className="num">{formatMoney(selected.balance)}</span>
            </p>
          )}
          <WalletSelect
            name="toWalletId"
            label="إلى"
            wallets={usable.filter((w) => w.id !== from)}
            value={to}
            onChange={setTo}
          />
        </>
      ) : (
        <>
          <WalletPicker
            kind={kind}
            wallets={usable}
            value={walletIds}
            onChange={setWalletIds}
            showBalance={!transaction}
          />
          <CategoryPicker kind={kind} categories={categories} selected={transaction?.categoryId} />
        </>
      )}
      <Field label="التاريخ">
        <input
          type="date"
          name="date"
          className="field"
          required
          max={today}
          defaultValue={transaction?.date ?? today}
        />
      </Field>
      <Field label="ملاحظات (اختياري)">
        <textarea
          name="note"
          rows={2}
          maxLength={500}
          className="field py-2"
          defaultValue={transaction?.note}
        />
      </Field>
    </ActionForm>
  );
}
