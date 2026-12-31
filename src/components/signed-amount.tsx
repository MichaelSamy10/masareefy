import { formatNumber } from "@/lib/money";
import type { TransactionKind } from "@/lib/types";

const SIGNS: Record<TransactionKind, string> = { income: "+", expense: "−", transfer: "" };

/** الإشارة والرقم معزولين من الشمال لليمين، عشان الإشارة ما تنطش للناحية التانية وسط العربي. */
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
