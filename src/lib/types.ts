export type FlowKind = "expense" | "income";
export type TransactionKind = FlowKind | "transfer";
export type RecurringMode = "auto" | "confirm";
export type PendingReason = "confirm" | "insufficient" | "archived";

export type WalletView = {
  id: string;
  name: string;
  color: string;
  openingBalance: number;
  balance: number;
  inTotal: boolean;
  archived: boolean;
};

export type CategoryView = {
  id: string;
  kind: FlowKind;
  name: string;
  emoji: string;
  /** Whether its expenses count as spending. */
  counted: boolean;
  archived: boolean;
};

export type TransactionView = {
  id: string;
  kind: TransactionKind;
  /** A balance correction, not real income or spending. */
  adjustment: boolean;
  amount: number;
  walletId: string;
  /** Other wallets that hold the same money. Counted once in totals. */
  alsoWalletIds: string[];
  toWalletId: string | null;
  categoryId: string | null;
  note: string;
  date: string;
};

export type RecurringView = {
  id: string;
  kind: FlowKind;
  name: string;
  amount: number;
  walletId: string;
  /** Other wallets that hold the same money. Counted once in totals. */
  alsoWalletIds: string[];
  categoryId: string;
  dayOfMonth: number;
  mode: RecurringMode;
  active: boolean;
  nextMonth: string;
};

export type PendingView = {
  id: string;
  dueDate: string;
  reason: PendingReason;
  recurring: RecurringView;
};
