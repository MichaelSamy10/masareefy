/** Wallet colors taken from Egyptian banknotes. All have a contrast above 5.5 with white. */
export const WALLET_COLORS = {
  blue: { label: "أزرق", hex: "#22697a" },
  pink: { label: "وردي", hex: "#a04a66" },
  green: { label: "أخضر", hex: "#35704c" },
  brown: { label: "بني", hex: "#8a4b30" },
  violet: { label: "بنفسجي", hex: "#62508f" },
  olive: { label: "زيتوني", hex: "#625e2c" },
} as const;

export type WalletColor = keyof typeof WALLET_COLORS;
export const WALLET_COLOR_KEYS = Object.keys(WALLET_COLORS) as [WalletColor, ...WalletColor[]];

export const walletHex = (color: string) =>
  (WALLET_COLORS[color as WalletColor] ?? WALLET_COLORS.blue).hex;
