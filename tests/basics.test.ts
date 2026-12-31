import { describe, expect, it } from "vitest";
import { isAllowedEmail } from "@/lib/allowlist";
import { dueDate, firstMonthFor, isDate, monthEnd, today } from "@/lib/dates";
import { formatMoney, parseMoney, toInput } from "@/lib/money";

describe("money", () => {
  it("parses Latin and Arabic digits to piastres", () => {
    expect(parseMoney("1500")).toBe(150_000);
    expect(parseMoney("1,500.5")).toBe(150_050);
    expect(parseMoney("١٥٠٠٫٧٥")).toBe(150_075);
    expect(parseMoney("0.29")).toBe(29);
  });
  it("rejects anything that is not a plain amount", () => {
    for (const bad of ["", "abc", "-5", "1.234", "1e5", "1234567890"]) {
      expect(parseMoney(bad)).toBeNull();
    }
  });
  it("round-trips through the input format", () => {
    for (const value of [1, 29, 100, 150_050]) expect(parseMoney(toInput(value))).toBe(value);
    expect(formatMoney(1_234_550)).toBe("12,345.50 ج.م");
  });
});

describe("dates", () => {
  it("uses Cairo time", () => {
    expect(today(new Date("2026-12-31T22:30:00Z"))).toBe("2027-01-01");
  });
  it("moves a late day to the end of short months", () => {
    expect(dueDate("2027-02", 31)).toBe("2027-02-28");
    expect(dueDate("2028-02", 30)).toBe("2028-02-29");
    expect(dueDate("2027-03", 31)).toBe("2027-03-31");
    expect(monthEnd("2027-04")).toBe("2027-04-30");
  });
  it("starts this month only if the day has not passed", () => {
    expect(firstMonthFor(15, "2027-01-15")).toBe("2027-01");
    expect(firstMonthFor(14, "2027-01-15")).toBe("2027-02");
    expect(firstMonthFor(1, "2026-12-31")).toBe("2027-01");
  });
  it("rejects dates that do not exist", () => {
    expect(isDate("2027-02-30")).toBe(false);
    expect(isDate("2027-02-28")).toBe(true);
  });
});

describe("allowlist", () => {
  it("matches whole emails only and denies everyone when empty", () => {
    expect(isAllowedEmail("Me@Example.com", "you@example.com, me@example.com")).toBe(true);
    expect(isAllowedEmail("notme@example.com", "me@example.com")).toBe(false);
    expect(isAllowedEmail("me@example.com", "")).toBe(false);
    expect(isAllowedEmail("", "")).toBe(false);
  });
});
