import { formatNumber } from "@/lib/money";
import { totalBalance } from "@/lib/total";
import type { WalletView } from "@/lib/types";

export function TotalBalance({ wallets }: { wallets: WalletView[] }) {
  return (
    <div>
      <p className="text-muted">إجمالي فلوسك</p>
      <p>
        <span className="num text-4xl font-bold">{formatNumber(totalBalance(wallets))}</span>{" "}
        <span className="text-muted">جنيه</span>
      </p>
    </div>
  );
}
