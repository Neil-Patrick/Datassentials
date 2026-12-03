import { describe, expect, it } from "vitest";
import { easeInOutCubic, SCROLL_MAX_MS, SCROLL_MIN_MS, scrollDuration, THUMB_MIN_PX, thumbGeometry } from "./scrollMath";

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

describe("thumbGeometry", () => {
  it("is the visible share of the page, at the top when not scrolled", () => {
    expect(thumbGeometry(0, 800, 3200, 800)).toEqual({ size: 200, offset: 0 });
  });

  it("reaches the bottom of the track at the bottom of the page", () => {
    expect(thumbGeometry(2400, 800, 3200, 800)).toEqual({ size: 200, offset: 600 });
    expect(thumbGeometry(1200, 800, 3200, 800)).toEqual({ size: 200, offset: 300 });
  });

  it("never goes past either end, e.g. during overscroll", () => {
    expect(thumbGeometry(-50, 800, 3200, 800).offset).toBe(0);
    expect(thumbGeometry(9999, 800, 3200, 800).offset).toBe(600);
  });

  it("keeps a minimum size on very long pages", () => {
    const { size, offset } = thumbGeometry(99_200, 800, 100_000, 800);
    expect(size).toBe(THUMB_MIN_PX);
    expect(offset).toBe(800 - THUMB_MIN_PX);
  });

  it("has no thumb when the page doesn't scroll", () => {
    expect(thumbGeometry(0, 800, 800, 800)).toEqual({ size: 0, offset: 0 });
    expect(thumbGeometry(0, 800, 500, 800)).toEqual({ size: 0, offset: 0 });
  });
});
