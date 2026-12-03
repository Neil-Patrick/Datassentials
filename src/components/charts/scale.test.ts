import { describe, expect, it } from "vitest";
import { columnPath, donutSlice, estimateTextWidth, formatTick, linear, nearestIndex, niceTicks, share } from "./scale";

describe("linear", () => {
  it("maps a domain onto a range, including inverted ranges", () => {
    const y = linear(0, 100, 200, 0);
    expect(y(0)).toBe(200);
    expect(y(50)).toBe(100);
    expect(y(100)).toBe(0);
  });

  it("maps a zero-width domain to the middle", () => {
    expect(linear(5, 5, 0, 10)(5)).toBe(5);
  });
});

describe("niceTicks", () => {
  it("covers the data with round steps", () => {
    expect(niceTicks(0, 87)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(niceTicks(0, 1431)).toEqual([0, 500, 1000, 1500]);
    expect(niceTicks(-3, 7)).toEqual([-4, -2, 0, 2, 4, 6, 8]);
  });

  it("avoids float noise", () => {
    for (const t of niceTicks(0, 0.3)) expect(String(t).length).toBeLessThan(6);
  });

  it("pads a single value, and handles zero", () => {
    expect(niceTicks(0, 0)).toEqual([0, 1]);
    const t = niceTicks(50, 50);
    expect(t[0]).toBeLessThan(50);
    expect(t[t.length - 1]).toBeGreaterThan(50);
  });
});

describe("formatTick", () => {
  it("writes numbers in full below 10,000 and compact once the axis reaches it", () => {
    expect(formatTick(2500, 7500)).toBe("2,500");
    expect(formatTick(20000, 40000)).toBe("20K");
    expect(formatTick(1_500_000, 2_000_000)).toBe("1.5M");
    expect(formatTick(-0, 10)).toBe("0");
  });
});

describe("share", () => {
  it("never shows a non-zero share as 0% or a partial one as 100%", () => {
    expect(share(1, 3)).toBe("33.3%");
    expect(share(1, 5000)).toBe("<0.1%");
    expect(share(4999, 5000)).toBe(">99.9%");
    expect(share(5, 5)).toBe("100%");
    expect(share(0, 0)).toBe("0%");
  });
});

describe("donutSlice", () => {
  it("draws a closed ring segment and a full ring without collapsing", () => {
    const quarter = donutSlice(50, 50, 40, 25, 0, Math.PI / 2);
    expect(quarter.startsWith("M 50.00 10.00")).toBe(true);
    expect(quarter.trim().endsWith("Z")).toBe(true);
    expect(donutSlice(50, 50, 40, 25, 0, Math.PI * 2).match(/M /g)).toHaveLength(2);
  });
});

describe("nearestIndex", () => {
  it("finds the closest value in a sorted list", () => {
    expect(nearestIndex([0, 10, 20], 4)).toBe(0);
    expect(nearestIndex([0, 10, 20], 6)).toBe(1);
    expect(nearestIndex([0, 10, 20], 99)).toBe(2);
    expect(nearestIndex([], 1)).toBe(-1);
  });
});

describe("estimateTextWidth", () => {
  it("grows with length", () => {
    expect(estimateTextWidth("46%")).toBeLessThan(estimateTextWidth("46.5%"));
  });
});

describe("columnPath", () => {
  it("rounds only the data end and draws nothing for an empty column", () => {
    const up = columnPath(0, 10, 20, 50);
    expect(up.startsWith("M0,60")).toBe(true);
    expect(up).toContain("Q0,10 4,10");
    expect(columnPath(0, 10, 20, 0)).toBe("");
    // A column thinner than 8px gets a smaller radius, never a pinched shape.
    expect(columnPath(0, 0, 4, 10)).toContain("Q0,0 2,0");
  });
});
