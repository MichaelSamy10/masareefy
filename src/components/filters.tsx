"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { formatMonth } from "@/lib/dates";

type Params = Record<string, string | undefined>;

function href(pathname: string, params: Params) {
  const query = new URLSearchParams(
    Object.entries(params).filter((entry): entry is [string, string] => !!entry[1]),
  );
  return `${pathname}?${query}`;
}

/** Month picker, plus extra filters on the transactions page. */
export function Filters({ month, months, params = {}, selects = [] }: {
  month: string;
  months: string[];
  params?: Params;
  selects?: { name: string; label: string; all: string; options: [string, string][] }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const go = (change: Params) => router.push(href(pathname, { month, ...params, ...change }));
  const index = months.indexOf(month);
  const step = (label: string, target: string | undefined) =>
    target ? (
      <Link className="btn btn-quiet" href={href(pathname, { ...params, month: target })}>
        {label}
      </Link>
    ) : (
      <span className="btn btn-quiet opacity-50" aria-disabled>
        {label}
      </span>
    );

  return (
    <div className="flex flex-wrap items-center gap-2">
      {step("السابق", months[index + 1])}
      <select
        aria-label="الشهر"
        className="field w-auto"
        value={month}
        onChange={(event) => go({ month: event.target.value })}
      >
        {months.map((option) => (
          <option key={option} value={option}>
            {formatMonth(option)}
          </option>
        ))}
      </select>
      {step("التالي", months[index - 1])}
      {selects.map(({ name, label, all, options }) => (
        <select
          key={name}
          aria-label={label}
          className="field w-auto max-w-full"
          value={params[name] ?? ""}
          onChange={(event) => go({ [name]: event.target.value })}
        >
          <option value="">{all}</option>
          {options.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      ))}
    </div>
  );
}
