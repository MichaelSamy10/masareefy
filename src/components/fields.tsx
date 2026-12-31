"use client";

import type { CategoryView, FlowKind, WalletView } from "@/lib/types";

export function Field({ label, hint, children }: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-sm text-muted">{hint}</span>}
    </label>
  );
}

export function AmountField({ name = "amount", label = "المبلغ بالجنيه", defaultValue, autoFocus, hint }: {
  name?: string;
  label?: string;
  defaultValue?: string;
  autoFocus?: boolean;
  hint?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      <input
        name={name}
        className="field num text-2xl font-semibold"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        required
        autoFocus={autoFocus}
        defaultValue={defaultValue}
      />
    </Field>
  );
}

export function WalletSelect({ name = "walletId", label, wallets, value, onChange }: {
  name?: string;
  label: string;
  wallets: WalletView[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <Field label={label}>
      <select
        name={name}
        className="field"
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" disabled>
          اختار محفظة
        </option>
        {wallets.map((wallet) => (
          <option key={wallet.id} value={wallet.id}>
            {wallet.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function CategoryPicker({ kind, categories, selected }: {
  kind: FlowKind;
  categories: CategoryView[];
  selected?: string | null;
}) {
  const options = categories.filter(
    (category) => category.kind === kind && (!category.archived || category.id === selected),
  );
  return (
    <fieldset key={kind}>
      <legend className="mb-1.5 font-medium">التصنيف</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((category) => (
          <label
            key={category.id}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 has-checked:border-brand has-checked:bg-brand has-checked:text-on-brand has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
          >
            <input
              type="radio"
              name="categoryId"
              value={category.id}
              required
              defaultChecked={category.id === selected}
              className="sr-only"
            />
            <span aria-hidden>{category.emoji}</span>
            {category.name}
          </label>
        ))}
      </div>
      {!options.length && <p className="text-muted">مفيش تصنيفات. ضيف واحد من صفحة التصنيفات.</p>}
    </fieldset>
  );
}

export function Segmented<T extends string>({ name, legend, options, value, onChange }: {
  name: string;
  legend: string;
  options: [T, string][];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="flex rounded-lg bg-sunken p-1">
        {options.map(([option, label]) => (
          <label
            key={option}
            className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-md px-2 text-center font-medium has-checked:bg-surface has-checked:text-brand has-focus-visible:outline-3 has-focus-visible:outline-brand"
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
