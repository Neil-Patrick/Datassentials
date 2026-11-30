import type { NumericStats, ValueCount } from "./types";

/**
 * Numeric summary of finite numbers.
 * - mean and std use Welford's online algorithm, which stays accurate when
 *   values are large and close together (e.g. timestamps).
 * - std is the sample standard deviation (divides by n - 1), matching
 *   pandas' default. null when fewer than 2 values.
 * - median is exact: computed from a sorted copy; the input is not mutated.
 * Returns null for an empty input.
 */
export function numericStats(values: readonly number[]): NumericStats | null {
  const n = values.length;
  if (n === 0) return null;

  let min = Infinity;
  let max = -Infinity;
  let mean = 0;
  let m2 = 0;
  for (let i = 0; i < n; i++) {
    const x = values[i];
    if (x < min) min = x;
    if (x > max) max = x;
    const delta = x - mean;
    mean += delta / (i + 1);
    m2 += delta * (x - mean);
  }

  return {
    kind: "numeric",
    count: n,
    min,
    max,
    mean,
    median: median(values),
    std: n < 2 ? null : Math.sqrt(m2 / (n - 1)),
  };
}

/** Exact median. Assumes a non-empty input. */
function median(values: readonly number[]): number {
  // Float64Array sorts numerically (Array#sort would sort as strings).
  const sorted = Float64Array.from(values).sort();
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Code-unit string order: deterministic, unlike locale-aware comparison. */
function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Sort value counts by count (highest first), breaking ties by value in
 * code-unit order so the result is the same on every machine.
 * @param limit keep only the first `limit` entries
 */
export function rankValueCounts(
  counts: Iterable<readonly [string, number]>,
  limit?: number,
): ValueCount[] {
  const ranked = Array.from(counts, ([value, count]) => ({ value, count }));
  ranked.sort((a, b) => b.count - a.count || compareStrings(a.value, b.value));
  return limit === undefined ? ranked : ranked.slice(0, limit);
}
