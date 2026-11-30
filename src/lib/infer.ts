import { parseIsoDate, type ParsedDate } from "./dates";
import {
  CATEGORICAL_MAX_DISTINCT,
  CATEGORICAL_MAX_DISTINCT_RATIO,
  TYPE_THRESHOLD,
} from "./limits";
import type { Cell, ColumnType, ValueKind } from "./types";

/**
 * Type inference.
 *
 * VALUE KINDS (classifyValue). Applied to non-missing values only; strings
 * are trimmed first. JSON primitives map directly (boolean -> boolean,
 * whole number -> integer, other number -> float).
 *   boolean  true / false / yes / no, case-insensitive. 0/1, t/f, y/n are NOT
 *            boolean: 0/1 columns stay integer.
 *   integer  optional sign + digits: 42, -12, +7, 007. Must fit a finite
 *            double (a 400-digit ID is a string).
 *   float    decimal or scientific: 3.14, -.5, 2., 1e10, 1E-3. Must be
 *            finite. No thousands separators, currency, hex, or Infinity.
 *   date     ISO 8601 only, see dates.ts.
 *   string   anything else.
 *
 * COLUMN TYPES (inferColumnType). With n = non-missing values and
 * T = TYPE_THRESHOLD (0.95), checked in this order:
 *   1. n = 0                                   -> empty
 *   2. booleans >= T of n                      -> boolean
 *   3. integers + floats >= T of n             -> integer if there are no
 *                                                 floats, else float
 *   4. dates >= T of n                         -> date
 *   5. strings >= T of n                       -> categorical if distinct
 *      values <= CATEGORICAL_MAX_DISTINCT and distinct / n <=
 *      CATEGORICAL_MAX_DISTINCT_RATIO, otherwise text
 *   6. otherwise                               -> mixed
 * Values that don't match the column's type are "non-conforming": counted,
 * sampled for the user, and excluded from numeric and date stats.
 */

const BOOLEAN_PATTERN = /^(true|false|yes|no)$/i;
const INTEGER_PATTERN = /^[+-]?\d+$/;
const FLOAT_PATTERN = /^[+-]?(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?$/;

/**
 * Kind of a single non-missing value. Check `isMissing` before calling.
 * @param onDate receives the parsed date when the value is a date, so
 *   callers that need it don't parse the value a second time
 */
export function classifyValue(
  value: Exclude<Cell, null>,
  onDate?: (parsed: ParsedDate) => void,
): ValueKind {
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "float";

  const s = value.trim();
  if (BOOLEAN_PATTERN.test(s)) return "boolean";
  if (INTEGER_PATTERN.test(s)) return Number.isFinite(Number(s)) ? "integer" : "string";
  if (FLOAT_PATTERN.test(s)) return Number.isFinite(Number(s)) ? "float" : "string";
  const date = parseIsoDate(s);
  if (date !== null) {
    onDate?.(date);
    return "date";
  }
  return "string";
}

export function emptyKindCounts(): Record<ValueKind, number> {
  return { boolean: 0, integer: 0, float: 0, date: 0, string: 0 };
}

export interface InferredType {
  type: ColumnType;
  /** Non-missing values that match `type`. */
  conformingCount: number;
}

/**
 * Column type from how many values of each kind it has.
 * @param uniqueCount distinct non-missing values in the column
 */
export function inferColumnType(
  kindCounts: Record<ValueKind, number>,
  uniqueCount: number,
): InferredType {
  const n =
    kindCounts.boolean + kindCounts.integer + kindCounts.float + kindCounts.date + kindCounts.string;
  if (n === 0) return { type: "empty", conformingCount: 0 };

  // Division (not threshold * n) so exact boundaries like 19/20 compare equal to 0.95.
  const reaches = (count: number) => count / n >= TYPE_THRESHOLD;

  if (reaches(kindCounts.boolean)) {
    return { type: "boolean", conformingCount: kindCounts.boolean };
  }

  const numeric = kindCounts.integer + kindCounts.float;
  if (reaches(numeric)) {
    return { type: kindCounts.float === 0 ? "integer" : "float", conformingCount: numeric };
  }

  if (reaches(kindCounts.date)) {
    return { type: "date", conformingCount: kindCounts.date };
  }

  if (reaches(kindCounts.string)) {
    const categorical =
      uniqueCount <= CATEGORICAL_MAX_DISTINCT && uniqueCount / n <= CATEGORICAL_MAX_DISTINCT_RATIO;
    return { type: categorical ? "categorical" : "text", conformingCount: kindCounts.string };
  }

  return { type: "mixed", conformingCount: n };
}

/** Whether a value of `kind` counts toward a column of `type`. */
export function conformsTo(kind: ValueKind, type: ColumnType): boolean {
  switch (type) {
    case "integer":
      return kind === "integer";
    case "float":
      return kind === "integer" || kind === "float";
    case "boolean":
      return kind === "boolean";
    case "date":
      return kind === "date";
    case "categorical":
    case "text":
      return kind === "string";
    case "mixed":
      return true;
    case "empty":
      return false;
  }
}
