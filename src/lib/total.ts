import type { WalletView } from "./types";

/** Sum of the active wallets the user chose to count, plus the active ones left out. */
export function totalBalance(wallets: WalletView[]) {
  const active = wallets.filter((w) => !w.archived);
  return {
    total: active.reduce((sum, w) => (w.inTotal ? sum + w.balance : sum), 0),
    excluded: active.filter((w) => !w.inTotal),
  };
}
