import { describe, expect, it } from "vitest";
import { easeInOutCubic, SCROLL_MAX_MS, SCROLL_MIN_MS, scrollDuration } from "./scrollMath";

describe("scrollDuration", () => {
  it("grows with distance, in either direction", () => {
    expect(scrollDuration(0)).toBe(SCROLL_MIN_MS);
    expect(scrollDuration(2000)).toBe(900);
    expect(scrollDuration(-2000)).toBe(900);
  });

  it("is capped for very long pages", () => {
    expect(scrollDuration(100_000)).toBe(SCROLL_MAX_MS);
  });
});

describe("easeInOutCubic", () => {
  it("starts at 0, ends at 1, and passes the middle at the halfway point", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
  });

  it("is gentle at both ends and never goes backwards", () => {
    expect(easeInOutCubic(0.1)).toBeLessThan(0.1);
    expect(easeInOutCubic(0.9)).toBeGreaterThan(0.9);
    let last = 0;
    for (let t = 0; t <= 1; t += 0.05) {
      const y = easeInOutCubic(t);
      expect(y).toBeGreaterThanOrEqual(last);
      last = y;
    }
  });

  it("clamps out-of-range input", () => {
    expect(easeInOutCubic(-1)).toBe(0);
    expect(easeInOutCubic(2)).toBe(1);
  });
});
