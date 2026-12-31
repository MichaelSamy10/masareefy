import { formatNumber } from "@/lib/money";
import { totalBalance } from "@/lib/total";
import type { WalletView } from "@/lib/types";

export function TotalBalance({ wallets }: { wallets: WalletView[] }) {
  const { total, excluded } = totalBalance(wallets);
  return (
    <div>
      <p className="text-muted">إجمالي فلوسك</p>
      <p>
        <span className="num text-4xl font-bold">{formatNumber(total)}</span>{" "}
        <span className="text-muted">جنيه</span>
      </p>
      {excluded.length > 0 && (
        <p className="mt-1 text-sm text-muted">من غير: {excluded.map((w) => w.name).join("، ")}</p>
      )}
    </div>
  );
}
