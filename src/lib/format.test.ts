import { describe, expect, it } from "vitest";
import { formatBytes, formatCount, formatNumber, formatPercent, formatShort } from "@/lib/format";

describe("formatCount", () => {
  it.each([
    [0, "0"],
    [999, "999"],
    [1234567, "1,234,567"],
  ])("formats %d as %s", (n, expected) => {
    expect(formatCount(n)).toBe(expected);
  });
});

describe("formatNumber", () => {
  it.each([
    [0, "0"],
    [-0, "0"],
    [42, "42"],
    [-3.5, "-3.5"],
    [1234.56789, "1,234.5679"],
    [1 / 3, "0.3333"],
    [0.0001, "0.0001"],
    [1e-7, "1.000e-7"],
    [-2.5e-9, "-2.500e-9"],
    [1e15, "1.000e+15"],
    [999_999_999_999_999, "999,999,999,999,999"],
    [123_456_789_012, "123,456,789,012"],
  ])("formats %d as %s", (x, expected) => {
    expect(formatNumber(x)).toBe(expected);
  });

  it("never shows a tiny non-zero value as zero", () => {
    expect(formatNumber(0.00000123)).not.toBe("0");
  });
});

describe("formatPercent", () => {
  it.each([
    [0, "0%"],
    [100, "100%"],
    [0.01, "<0.1%"],
    [0.049, "<0.1%"],
    [0.05, "0.1%"],
    [12.345, "12.3%"],
    [99.94, "99.9%"],
    [99.95, ">99.9%"],
    [99.999, ">99.9%"],
  ])("formats %d as %s", (pct, expected) => {
    expect(formatPercent(pct)).toBe(expected);
  });
});

describe("formatBytes", () => {
  it.each([
    [500, "500 B"],
    [2048, "2.0 KB"],
    [47_185_969, "45.0 MB"],
  ])("formats %d as %s", (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected);
  });
});

describe("formatShort", () => {
  it.each([
    [66.7792, "66.78"],
    [1234.5, "1,234.5"],
    [0, "0"],
    [-0, "0"],
    [0.005, "0.01"],
    [0.004, "4.00e-3"],
    [-2.345678, "-2.35"],
    [1e15, "1.00e+15"],
    [Infinity, "Infinity"],
  ])("formats %d as %s", (x, expected) => {
    expect(formatShort(x)).toBe(expected);
  });
});
