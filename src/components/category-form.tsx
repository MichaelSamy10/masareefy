"use client";

import { saveCategory } from "@/lib/actions";
import type { CategoryView, FlowKind } from "@/lib/types";
import { ActionForm } from "./action-form";
import { Field } from "./fields";

export function CategoryForm({ kind, category }: { kind: FlowKind; category?: CategoryView }) {
  return (
    <ActionForm
      action={saveCategory}
      submit={category ? "احفظ التعديل" : "ضيف التصنيف"}
      hidden={category ? { id: category.id, kind } : { kind }}
    >
      <Field label="اسم التصنيف">
        <input
          name="name"
          className="field"
          required
          maxLength={40}
          autoFocus
          defaultValue={category?.name}
        />
      </Field>
      <Field label="الرمز" hint="أي emoji من لوحة المفاتيح.">
        <input
          name="emoji"
          className="field max-w-24 text-center text-2xl"
          required
          autoComplete="off"
          defaultValue={category?.emoji ?? "📌"}
        />
      </Field>
    </ActionForm>
  );
}
