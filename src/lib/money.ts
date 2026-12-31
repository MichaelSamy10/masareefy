/** Largest amount allowed: EGP 999,999,999.99. */
export const MAX_PIASTRES = 99_999_999_999;

/** Converts typed text (Arabic or Latin digits) to piastres, or null if it is not a valid amount. */
export function parseMoney(input: string): number | null {
  const normalized = input
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/٫/g, ".")
    .replace(/[٬,\s]/g, "");
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

/** Piastres as text for an amount field: 1500 or 1500.50 */
export function toInput(piastres: number): string {
  return piastres % 100 === 0 ? String(piastres / 100) : (piastres / 100).toFixed(2);
}

export function formatNumber(piastres: number): string {
  const digits = piastres % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(piastres / 100);
}

export const formatMoney = (piastres: number) => `${formatNumber(piastres)} ج.م`;
