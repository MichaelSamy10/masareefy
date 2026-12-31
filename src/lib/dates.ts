export const TIME_ZONE = "Africa/Cairo";
const LOCALE = "ar-EG-u-nu-latn";

/** Today's date in Egypt as YYYY-MM-DD, whatever the server's time zone. */
export function today(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export const monthOf = (date: string) => date.slice(0, 7);

export const isMonth = (value: unknown): value is string =>
  typeof value === "string" && /^[12]\d{3}-(0[1-9]|1[0-2])$/.test(value);

export function isDate(value: string): boolean {
  if (!/^[12]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function addMonths(month: string, count: number): string {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 1 + count, 1)).toISOString().slice(0, 7);
}

function daysInMonth(month: string): number {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
}

export const monthStart = (month: string) => `${month}-01`;
export const monthEnd = (month: string) => `${month}-${daysInMonth(month)}`;

/** Due date of a recurring item in a month. Short months use their last day. */
export function dueDate(month: string, dayOfMonth: number): string {
  return `${month}-${String(Math.min(dayOfMonth, daysInMonth(month))).padStart(2, "0")}`;
}

/** First month whose due date has not passed yet (today counts). */
export function firstMonthFor(dayOfMonth: number, todayDate: string): string {
  const month = monthOf(todayDate);
  return dueDate(month, dayOfMonth) >= todayDate ? month : addMonths(month, 1);
}

const format = (value: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", ...options }).format(new Date(`${value}T00:00:00Z`));

export const formatDate = (date: string) =>
  format(date, { weekday: "long", day: "numeric", month: "long" });
export const formatShortDate = (date: string) =>
  format(date, { day: "numeric", month: "long", year: "numeric" });
export const formatMonth = (month: string) =>
  format(monthStart(month), { month: "long", year: "numeric" });
