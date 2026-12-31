"use client";

import { useState } from "react";
import { adjustBalance } from "@/lib/actions";
import { formatMoney, parseMoney } from "@/lib/money";
import type { WalletView } from "@/lib/types";
import { ActionForm } from "./action-form";
import { Field } from "./fields";

/** Sets a wallet to the money that is really in it. The server works out the difference. */
export function BalanceForm({ wallet }: { wallet: WalletView }) {
  const [value, setValue] = useState("");
  const actual = parseMoney(value);
  const difference = actual === null ? null : actual - wallet.balance;

  return (
    <ActionForm action={adjustBalance} submit="ظبط الرصيد" hidden={{ id: wallet.id }}>
      <p>
        الرصيد المتسجل <span className="num font-semibold">{formatMoney(wallet.balance)}</span>
      </p>
      <Field label="معاك فيها كام فعلًا؟">
        <input
          name="balance"
          className="field num text-2xl font-semibold"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          required
          autoFocus
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </Field>
      <p aria-live="polite" className="text-sm text-muted">
        {difference === null
          ? "اكتب الرصيد كله، مش الفرق."
          : difference === 0
            ? "الرصيد مظبوط، مفيش فرق."
            : `${difference > 0 ? "هيزيد" : "هينقص"} ${formatMoney(Math.abs(difference))}، ومش هيتحسب ${difference > 0 ? "دخل" : "مصروف"}.`}
      </p>
      <Field label="ملاحظة (اختياري)">
        <input name="note" className="field" maxLength={500} placeholder="مثلًا: فلوس كنت ناسيها" />
      </Field>
    </ActionForm>
  );
}
