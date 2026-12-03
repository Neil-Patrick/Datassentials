import { describe, expect, it } from "vitest";
import { FILL_MS, HOLD_MS, overallFraction, phaseAt, releaseAt, shownFill } from "./loadingBar";

describe("overallFraction", () => {
  it("places each phase on one bar, in order", () => {
    expect(overallFraction("reading", null)).toBe(0);
    expect(overallFraction("parsing", 0)).toBeCloseTo(0.05);
    expect(overallFraction("parsing", 1)).toBeCloseTo(0.6);
    expect(overallFraction("profiling", 0.5)).toBeCloseTo(0.75);
    expect(overallFraction("duplicates", 1)).toBe(1);
  });
  it("clamps out-of-range fractions", () => {
    expect(overallFraction("parsing", -1)).toBeCloseTo(0.05);
    expect(overallFraction("parsing", 2)).toBeCloseTo(0.6);
  });
});

describe("phaseAt", () => {
  it("names the phase whose span holds the fill", () => {
    expect(phaseAt(0)).toBe("reading");
    expect(phaseAt(0.3)).toBe("parsing");
    expect(phaseAt(0.7)).toBe("profiling");
    expect(phaseAt(0.95)).toBe("duplicates");
    expect(phaseAt(1)).toBe("duplicates");
  });
});

describe("shownFill", () => {
  it("fills over FILL_MS when the analysis is instant", () => {
    expect(shownFill(0, 1, true)).toBe(0);
    expect(shownFill(FILL_MS / 2, 1, true)).toBeCloseTo(0.5);
    expect(shownFill(FILL_MS, 1, true)).toBe(1);
    expect(shownFill(FILL_MS * 5, 1, true)).toBe(1);
  });
  it("never runs ahead of the real progress", () => {
    expect(shownFill(FILL_MS * 3, 0.4, false)).toBeCloseTo(0.4);
    expect(shownFill(FILL_MS / 4, 0.9, false)).toBeCloseTo(0.25);
  });
  it("jumps to full once a slow analysis is done", () => {
    expect(shownFill(FILL_MS * 4, 0.7, true)).toBe(1);
  });
});

describe("releaseAt", () => {
  it("waits for a full bar plus the hold on an instant file", () => {
    expect(releaseAt(20)).toBe(FILL_MS + HOLD_MS);
  });
  it("adds only the hold to a slow file", () => {
    expect(releaseAt(4000)).toBe(4000 + HOLD_MS);
  });
  it("never adds more than FILL_MS + HOLD_MS", () => {
    for (const done of [0, 300, 999, 1000, 2500]) expect(releaseAt(done) - done).toBeLessThanOrEqual(FILL_MS + HOLD_MS);
  });
});
