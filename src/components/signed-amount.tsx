import { formatNumber } from "@/lib/money";
import type { TransactionKind } from "@/lib/types";

const SIGNS: Record<TransactionKind, string> = { income: "+", expense: "−", transfer: "" };

/** Sign and number are isolated left to right so the sign keeps its side inside RTL text. */
export function SignedAmount({ kind, amount }: { kind: TransactionKind; amount: number }) {
  return (
    <p className={`num font-semibold ${kind === "income" ? "text-gain" : ""}`}>
      <bdi dir="ltr">
        {SIGNS[kind]}
        {formatNumber(amount)}
      </bdi>{" "}
      ج.م
    </p>
  );
}
