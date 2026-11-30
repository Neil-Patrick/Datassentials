import { describe, expect, it } from "vitest";
import { formatIsoDate, parseIsoDate } from "@/lib/dates";

describe("parseIsoDate: accepted forms", () => {
  it.each([
    ["2024-01-31", Date.UTC(2024, 0, 31), false],
    ["2024/01/31", Date.UTC(2024, 0, 31), false],
    ["2024-02-29", Date.UTC(2024, 1, 29), false],
    ["2000-02-29", Date.UTC(2000, 1, 29), false],
    ["2024-01-31T10:20", Date.UTC(2024, 0, 31, 10, 20), true],
    ["2024-01-31 10:20", Date.UTC(2024, 0, 31, 10, 20), true],
    ["2024/01/31 10:20:30", Date.UTC(2024, 0, 31, 10, 20, 30), true],
    ["2024-01-31T10:20:30Z", Date.UTC(2024, 0, 31, 10, 20, 30), true],
    ["2024-01-31T10:20:30.123", Date.UTC(2024, 0, 31, 10, 20, 30, 123), true],
    ["2024-01-31T10:20:30.5", Date.UTC(2024, 0, 31, 10, 20, 30, 500), true],
    ["2024-01-31T10:20:30.123456789Z", Date.UTC(2024, 0, 31, 10, 20, 30, 123), true],
    ["2024-01-31T10:20:30.123+02:00", Date.UTC(2024, 0, 31, 8, 20, 30, 123), true],
    ["2024-01-31T10:20-05:30", Date.UTC(2024, 0, 31, 15, 50), true],
    ["2024-01-01T00:30+01:00", Date.UTC(2023, 11, 31, 23, 30), true],
    ["2024-01-31T00:00:00", Date.UTC(2024, 0, 31), true],
  ])("parses %s", (input, ms, hasTime) => {
    expect(parseIsoDate(input)).toEqual({ ms, hasTime });
  });

  it("reads times without a timezone as UTC, not local time", () => {
    // Both must land on the same instant regardless of the machine's TZ.
    expect(parseIsoDate("2024-01-01T00:00")?.ms).toBe(parseIsoDate("2024-01-01")?.ms);
    expect(parseIsoDate("2024-01-01T00:00")?.ms).toBe(Date.UTC(2024, 0, 1));
  });

  it("agrees with Date for every day across several centuries", () => {
    // Walk 1899-12-25 .. 2101-01-05 one day at a time, plus a few far years.
    const start = Date.UTC(1899, 11, 25);
    const end = Date.UTC(2101, 0, 5);
    for (let ms = start; ms <= end; ms += 86_400_000) {
      const iso = new Date(ms).toISOString().slice(0, 10);
      expect(parseIsoDate(iso)?.ms).toBe(ms);
    }
    for (const iso of ["0001-01-01", "0400-02-29", "1600-03-01", "9999-12-31"]) {
      expect(parseIsoDate(iso)?.ms).toBe(Date.parse(`${iso}T00:00:00Z`));
    }
  });

  it("does not map two-digit years to the 1900s", () => {
    const parsed = parseIsoDate("0050-06-15");
    expect(parsed).not.toBeNull();
    expect(new Date(parsed!.ms).getUTCFullYear()).toBe(50);
  });
});

describe("parseIsoDate: rejected forms", () => {
  it.each([
    ["impossible day", "2024-02-30"],
    ["Feb 29 in a non-leap year", "2023-02-29"],
    ["Feb 29 in a century non-leap year", "1900-02-29"],
    ["31st of a 30-day month", "2024-04-31"],
    ["month 13", "2024-13-01"],
    ["month 00", "2024-00-10"],
    ["day 00", "2024-01-00"],
    ["unpadded fields", "2024-1-5"],
    ["ambiguous slash date", "01/02/2024"],
    ["day-first slash date", "31/01/2024"],
    ["mixed separators", "2024-01/31"],
    ["hour 24", "2024-01-31T24:00"],
    ["minute 60", "2024-01-31T10:60"],
    ["leap second", "2024-01-31T23:59:60"],
    ["timezone without time", "2024-01-31Z"],
    ["offset without colon", "2024-01-31T10:20+0200"],
    ["offset hours out of range", "2024-01-31T10:20+24:00"],
    ["lowercase t", "2024-01-31t10:20"],
    ["hours only", "2024-01-31T10"],
    ["trailing text", "2024-01-31 tomorrow"],
    ["leading space (input must be trimmed)", " 2024-01-31"],
    ["year only", "2024"],
    ["year and month only", "2024-01"],
    ["plain number", "20240131"],
    ["empty string", ""],
    ["word", "yesterday"],
  ])("rejects %s (%s)", (_label, input) => {
    expect(parseIsoDate(input)).toBeNull();
  });
});

describe("formatIsoDate", () => {
  it("formats date-only values as YYYY-MM-DD", () => {
    expect(formatIsoDate(Date.UTC(2024, 0, 31), false)).toBe("2024-01-31");
  });

  it("formats values with time as full ISO in UTC", () => {
    expect(formatIsoDate(Date.UTC(2024, 0, 31, 8, 20, 30, 123), true)).toBe(
      "2024-01-31T08:20:30.123Z",
    );
  });

  it("round-trips a parsed value", () => {
    const parsed = parseIsoDate("2024-01-31T10:20:30.123+02:00")!;
    expect(formatIsoDate(parsed.ms, parsed.hasTime)).toBe("2024-01-31T08:20:30.123Z");
  });
});
