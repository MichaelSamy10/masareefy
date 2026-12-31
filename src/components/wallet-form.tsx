"use client";

import { saveWallet } from "@/lib/actions";
import { toInput } from "@/lib/money";
import { WALLET_COLOR_KEYS, WALLET_COLORS } from "@/lib/palette";
import type { WalletView } from "@/lib/types";
import { ActionForm } from "./action-form";
import { AmountField, Field } from "./fields";

export function WalletForm({ wallet }: { wallet?: WalletView }) {
  return (
    <ActionForm
      action={saveWallet}
      submit={wallet ? "احفظ التعديل" : "ضيف المحفظة"}
      hidden={wallet && { id: wallet.id }}
    >
      <Field label="اسم المحفظة">
        <input
          name="name"
          className="field"
          required
          maxLength={40}
          autoFocus
          placeholder="مثلًا: كاش، الحساب الجاري"
          defaultValue={wallet?.name}
        />
      </Field>
      <AmountField
        name="openingBalance"
        label="الرصيد الافتتاحي بالجنيه"
        hint="الفلوس اللي كانت في المحفظة قبل أول عملية تسجلها هنا."
        defaultValue={toInput(wallet?.openingBalance ?? 0)}
      />
      <fieldset>
        <legend className="mb-1.5 font-medium">اللون</legend>
        <div className="flex flex-wrap gap-3">
          {WALLET_COLOR_KEYS.map((key) => (
            <label
              key={key}
              title={WALLET_COLORS[key].label}
              style={{ background: WALLET_COLORS[key].hex }}
              className="grid h-11 w-16 cursor-pointer place-items-center rounded-md text-white has-checked:outline-3 has-checked:outline-offset-2 has-checked:outline-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-brand"
            >
              <input
                type="radio"
                name="color"
                value={key}
                defaultChecked={key === (wallet?.color ?? "blue")}
                className="sr-only"
              />
              <span className="text-xs">{WALLET_COLORS[key].label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </ActionForm>
  );
}
