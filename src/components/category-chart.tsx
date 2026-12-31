import Link from "next/link";
import { formatMoney } from "@/lib/money";

export type CategorySpending = { id: string; emoji: string; name: string; amount: number };

/** One hue from strong to light, so the shade shows the order. Smaller categories share a neutral. */
const SHADES = [1, 2, 3, 4, 5].map((step) => `var(--rank-${step})`);
const REST = "var(--field)";

const RADIUS = 80;
const LENGTH = 2 * Math.PI * RADIUS;
const GAP = 3;

const percent = (part: number, total: number) => {
  const share = (part / total) * 100;
  return `${share < 1 ? "<1" : Math.round(share)}%`;
};

/** Share of each category in the month. Rows come highest first. */
export function CategoryChart({ rows, month }: { rows: CategorySpending[]; month: string }) {
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const slices = rows.slice(0, SHADES.length).map((row, i) => ({
    key: row.id,
    label: row.name,
    amount: row.amount,
    color: SHADES[i],
  }));
  const rest = rows.slice(SHADES.length).reduce((sum, row) => sum + row.amount, 0);
  if (rest) slices.push({ key: "rest", label: "باقي التصنيفات", amount: rest, color: REST });
  const [top] = rows;

  return (
    <div className="mt-4 grid items-center gap-6 sm:grid-cols-[14rem_1fr] sm:gap-10">
      <Ring slices={slices} total={total}>
        <span aria-hidden className="text-3xl">
          {top.emoji}
        </span>
        <span className="num text-3xl font-bold">{percent(top.amount, total)}</span>
        <span className="line-clamp-2 text-sm text-muted">{top.name}</span>
      </Ring>
      <ol>
        {rows.map((row, i) => (
          <li key={row.id}>
            <Link
              href={`/transactions?month=${month}&category=${row.id}`}
              className="group flex min-h-11 items-center gap-3 rounded-lg py-1.5"
            >
              <span
                aria-hidden
                className="size-3.5 shrink-0 rounded-sm"
                style={{ background: SHADES[i] ?? REST }}
              />
              <span className="min-w-0 flex-1 font-medium wrap-anywhere group-hover:underline">
                <span aria-hidden>{row.emoji}</span> {row.name}
              </span>
              <span className="num font-semibold">{formatMoney(row.amount)}</span>
              <span className="num min-w-10 text-end text-sm text-muted">
                {percent(row.amount, total)}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The same ring before there is anything to divide. */
export function EmptyCategoryChart({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-4 grid items-center gap-6 sm:grid-cols-[14rem_1fr] sm:gap-10">
      <Ring slices={[]} total={0}>
        <span className="num text-3xl font-bold text-muted">0%</span>
      </Ring>
      <p className="text-muted">{children}</p>
    </div>
  );
}

function Ring({ slices, total, children }: {
  slices: { key: string; label: string; amount: number; color: string }[];
  total: number;
  children: React.ReactNode;
}) {
  const gap = slices.length > 1 ? GAP : 0;
  let start = 0;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-56">
      {/* The list beside it has every value, so screen readers skip the drawing */}
      <svg viewBox="0 0 200 200" aria-hidden className="size-full -rotate-90" fill="none" strokeWidth="26">
        {!slices.length && <circle cx="100" cy="100" r={RADIUS} stroke="var(--sunken)" />}
        {slices.map(({ key, label, amount, color }) => {
          const length = (amount / total) * LENGTH;
          const offset = -start;
          start += length;
          return (
            <circle
              key={key}
              cx="100"
              cy="100"
              r={RADIUS}
              stroke={color}
              strokeDasharray={`${Math.max(length - gap, 1)} ${LENGTH}`}
              strokeDashoffset={offset}
            >
              <title>{`${label}: ${formatMoney(amount)} (${percent(amount, total)})`}</title>
            </circle>
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-[22%] flex flex-col items-center justify-center text-center leading-tight">
        {children}
      </div>
    </div>
  );
}
