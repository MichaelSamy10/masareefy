import { formatMoney, formatNumber } from "@/lib/money";
import { WALLET_COLOR_KEYS, walletHex, type WalletColor } from "@/lib/palette";
import type { WalletView } from "@/lib/types";
import { Rosette } from "./rosette";

/** A wallet drawn as a banknote. Its color and pattern come from the color the user chose. */
export function WalletNote({ wallet, spent, children }: {
  wallet: WalletView;
  spent?: number;
  children?: React.ReactNode;
}) {
  const seed = Math.max(0, WALLET_COLOR_KEYS.indexOf(wallet.color as WalletColor));
  return (
    <article
      style={{ background: walletHex(wallet.color) }}
      className="relative isolate flex min-h-40 flex-col overflow-hidden rounded-md p-5 text-white"
    >
      <Rosette seed={seed} className="absolute -left-12 top-1/2 -z-10 size-60 -translate-y-1/2 opacity-30" />
      <h3 className="pe-10 font-medium wrap-anywhere">
        {wallet.name}
        {wallet.archived && " (مؤرشفة)"}
      </h3>
      <p className="num mt-1 text-3xl font-semibold" aria-label={`الرصيد ${formatMoney(wallet.balance)}`}>
        {formatNumber(wallet.balance)}
      </p>
      <div className="mt-auto pt-3">
        {spent !== undefined && (
          <p>
            صرفت منها <span className="num font-semibold">{formatMoney(spent)}</span>
          </p>
        )}
        {children}
      </div>
    </article>
  );
}
