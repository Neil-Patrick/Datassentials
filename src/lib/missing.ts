import type { Cell } from "./types";

/**
 * Missing-value rules. This is the only place that decides what "missing"
 * means; every metric and check uses `isMissing`.
 *
 * A cell is missing when it is:
 * - `null` or `undefined` (JSON null, or a key absent from a JSON record)
 * - the number NaN (cannot come from JSON.parse; handled defensively)
 * - a string that, after trimming whitespace, is empty
 * - a string that, after trimming, is exactly one of MISSING_TOKENS
 *
 * Tokens are matched case-sensitively on purpose: `Na` (sodium) or `nA` are
 * real values, not missing ones.
 *
 * Deliberately NOT missing: `0`, `false`, `-`, `none`, `None`, `?`, `#N/A`.
 * They are ordinary values and are profiled as such.
 */
export const MISSING_TOKENS: readonly string[] = [
  "NA",
  "na",
  "N/A",
  "n/a",
  "null",
  "NULL",
  "Null",
  "NaN",
  "nan",
];

const TOKEN_SET = new Set(MISSING_TOKENS);

export function isMissing(value: Cell | undefined): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "number") return Number.isNaN(value);
  if (typeof value === "boolean") return false;
  const trimmed = value.trim();
  return trimmed === "" || TOKEN_SET.has(trimmed);
}
