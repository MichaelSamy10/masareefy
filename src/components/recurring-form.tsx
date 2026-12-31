"use client";

import { useState } from "react";
import { saveRecurring } from "@/lib/actions";
import { dueDate, firstMonthFor, formatShortDate } from "@/lib/dates";
import { toInput } from "@/lib/money";
import type { CategoryView, FlowKind, RecurringMode, RecurringView, WalletView } from "@/lib/types";
import { ActionForm } from "./action-form";
import { AmountField, CategoryPicker, Field, Segmented, WalletSelect } from "./fields";

export function RecurringForm({ wallets, categories, today, rule }: {
  wallets: WalletView[];
  categories: CategoryView[];
  today: string;
  rule?: RecurringView;
}) {
  const usable = wallets.filter((w) => !w.archived);
  const [kind, setKind] = useState<FlowKind>(rule?.kind ?? "expense");
  const [mode, setMode] = useState<RecurringMode>(rule?.mode ?? "auto");
  const [day, setDay] = useState(rule?.dayOfMonth ?? 1);
  const [walletId, setWalletId] = useState(
    usable.some((w) => w.id === rule?.walletId)
      ? rule!.walletId
      : usable.length === 1
        ? usable[0].id
        : "",
  );
  const first = firstMonthFor(day, today);
  const month = rule && rule.nextMonth > first ? rule.nextMonth : first;

  return (
    <ActionForm
      action={saveRecurring}
      submit={rule ? "احفظ التعديل" : "ضيف العملية الثابتة"}
      hidden={rule && { id: rule.id }}
    >
      <Segmented
        name="kind"
        legend="نوع العملية"
        options={[["expense", "مصروف"], ["income", "دخل"]]}
        value={kind}
        onChange={setKind}
      />
      <Field label="الاسم">
        <input
          name="name"
          className="field"
          required
          maxLength={40}
          autoFocus
          placeholder={kind === "income" ? "مثلًا: المرتب" : "مثلًا: الإيجار"}
          defaultValue={rule?.name}
        />
      </Field>
      <AmountField defaultValue={rule && toInput(rule.amount)} />
      <WalletSelect
        label={kind === "income" ? "في محفظة" : "من محفظة"}
        wallets={usable}
        value={walletId}
        onChange={setWalletId}
      />
      <CategoryPicker
        kind={kind}
        categories={categories.filter((c) => !c.archived)}
        selected={rule?.categoryId}
      />
      <Field label="يوم كام في الشهر" hint={`الميعاد الجاي ${formatShortDate(dueDate(month, day))}.`}>
        <select
          name="dayOfMonth"
          className="field"
          value={day}
          onChange={(event) => setDay(Number(event.target.value))}
        >
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i + 1}>{i + 1}</option>
          ))}
        </select>
      </Field>
      {day > 28 && (
        <p className="-mt-2 text-sm text-muted">في الشهور الأقصر هتتسجل آخر يوم في الشهر.</p>
      )}
      <div>
        <p className="mb-1.5 font-medium">لما ييجي الميعاد</p>
        <Segmented
          name="mode"
          legend="لما ييجي الميعاد"
          options={[["auto", "تتسجل لوحدها"], ["confirm", "تستنى تأكيدي"]]}
          value={mode}
          onChange={setMode}
        />
        {mode === "auto" && kind === "expense" && (
          <p className="mt-1.5 text-sm text-muted">لو الرصيد مش كفاية، هتستنى تأكيدك.</p>
        )}
      </div>
    </ActionForm>
  );
}
