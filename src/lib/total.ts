import type { WalletView } from "./types";

/** Sum of the active wallets the user chose to count. */
export function totalBalance(wallets: WalletView[]) {
  return wallets.reduce((sum, w) => (w.inTotal && !w.archived ? sum + w.balance : sum), 0);
}
