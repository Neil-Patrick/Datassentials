import { describe, expect, it } from "vitest";
import { numericStats, rankValueCounts } from "@/lib/stats";

// Reference values were computed with pandas: Series(values).std() etc.
describe("numericStats", () => {
  it("returns null for no values", () => {
    expect(numericStats([])).toBeNull();
  });

  it("matches pandas for [1, 2, 3, 4]", () => {
    const s = numericStats([1, 2, 3, 4])!;
    expect(s).toMatchObject({ kind: "numeric", count: 4, min: 1, max: 4, mean: 2.5, median: 2.5 });
    expect(s.std).toBeCloseTo(1.2909944487358056, 12);
  });

  it("matches pandas for [2, 4, 4, 4, 5, 5, 7, 9]", () => {
    const s = numericStats([2, 4, 4, 4, 5, 5, 7, 9])!;
    expect(s.mean).toBe(5);
    expect(s.median).toBe(4.5);
    expect(s.std).toBeCloseTo(2.138089935299395, 12);
  });

  it("handles negatives and floats", () => {
    const s = numericStats([-1.5, 0, 2.5])!;
    expect(s.min).toBe(-1.5);
    expect(s.max).toBe(2.5);
    expect(s.mean).toBeCloseTo(1 / 3, 12);
    expect(s.median).toBe(0);
    expect(s.std).toBeCloseTo(2.0207259421636903, 12);
  });

  it("takes the middle value for odd counts", () => {
    expect(numericStats([5, 1, 3])!.median).toBe(3);
  });

  it("sorts numerically, not as strings", () => {
    expect(numericStats([10, 9, 100, 2])!.median).toBe(9.5);
  });

  it("does not mutate the input", () => {
    const values = [3, 1, 2];
    numericStats(values);
    expect(values).toEqual([3, 1, 2]);
  });

  it("returns null std for a single value", () => {
    expect(numericStats([7])).toEqual({
      kind: "numeric",
      count: 1,
      min: 7,
      max: 7,
      mean: 7,
      median: 7,
      std: null,
    });
  });

  it("computes std for two values", () => {
    expect(numericStats([1, 3])!.std).toBeCloseTo(Math.SQRT2, 12);
  });

  it("returns std 0 for identical values", () => {
    expect(numericStats([4, 4, 4])!.std).toBe(0);
  });

  it("stays accurate for large values close together", () => {
    const offset = 1e9;
    const s = numericStats([4, 7, 13, 16].map((v) => v + offset))!;
    expect(s.mean).toBe(offset + 10);
    expect(s.std).toBeCloseTo(5.477225575051661, 6);
  });

  it("handles a large input", () => {
    const values = Array.from({ length: 100_001 }, (_, i) => i);
    const s = numericStats(values)!;
    expect(s.median).toBe(50_000);
    expect(s.mean).toBe(50_000);
  });
});

describe("rankValueCounts", () => {
  const counts = new Map([
    ["b", 3],
    ["a", 3],
    ["c", 5],
    ["d", 1],
    ["B", 3],
  ]);

  it("orders by count, then by value in code-unit order", () => {
    expect(rankValueCounts(counts)).toEqual([
      { value: "c", count: 5 },
      { value: "B", count: 3 },
      { value: "a", count: 3 },
      { value: "b", count: 3 },
      { value: "d", count: 1 },
    ]);
  });

  it("applies the limit", () => {
    expect(rankValueCounts(counts, 2).map((v) => v.value)).toEqual(["c", "B"]);
  });

  it("is independent of insertion order", () => {
    const reversed = new Map(Array.from(counts).reverse());
    expect(rankValueCounts(reversed)).toEqual(rankValueCounts(counts));
  });

  it("returns an empty list for no values", () => {
    expect(rankValueCounts(new Map())).toEqual([]);
  });
});
