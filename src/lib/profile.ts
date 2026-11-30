import { formatIsoDate, type ParsedDate } from "./dates";
import { ValueCounter } from "./counter";
import { classifyValue, conformsTo, emptyKindCounts, inferColumnType } from "./infer";
import {
  DISPLAY_VALUE_MAX_CHARS,
  EXAMPLES_LIMIT,
  NON_CONFORMING_EXAMPLES_LIMIT,
  TOP_VALUES_LIMIT,
  TYPE_THRESHOLD,
  VALUE_COUNTS_MAX_DISTINCT,
} from "./limits";
import { isMissing, MISSING_TOKENS } from "./missing";
import { numericStats, rankValueCounts } from "./stats";
import type {
  Cell,
  ColumnHeader,
  ColumnProfile,
  DatasetProfile,
  DatasetSource,
  DateStats,
  ParseIssue,
  Table,
  ValueKind,
} from "./types";

/**
 * Dataset profiling: a normalized Table in, a DatasetProfile out.
 * Pure and deterministic: the same table always gives the same profile.
 *
 * Definitions:
 * - Missing: see missing.ts.
 * - Unique / top values / examples: based on the raw value as text (cells
 *   are not trimmed; in JSON, 1 and "1" count as the same value).
 * - Examples: the first distinct non-missing values in row order.
 * - Duplicate rows: rows that exactly repeat an earlier row, like pandas
 *   `duplicated().sum()`. All missing values compare equal ("" equals "NA").
 * - Display values (examples, top values, value counts) are truncated to
 *   DISPLAY_VALUE_MAX_CHARS characters with a trailing ellipsis; counts are
 *   always computed on the full value.
 */

export const ENGINE_VERSION = "0.1.0";

const KINDS: readonly ValueKind[] = ["boolean", "integer", "float", "date", "string"];
const MISSING_CODE = 255;

/** Progress steps: columns report 0..1; duplicate detection has no fraction. */
export type ProfileStep = "columns" | "duplicates";

export function profileTable(
  table: Table,
  source: DatasetSource,
  issues: ParseIssue[] = [],
  onProgress?: (step: ProfileStep, fraction: number | null) => void,
): DatasetProfile {
  const rowCount = table.rows.length;
  const columnCount = table.columns.length;

  const columns: ColumnProfile[] = [];
  let missingCellCount = 0;
  table.columns.forEach((header, i) => {
    const column = profileColumn(table.rows, header, rowCount);
    missingCellCount += column.missingCount;
    columns.push(column);
    onProgress?.("columns", (i + 1) / columnCount);
  });

  onProgress?.("duplicates", null);
  const duplicateRowCount = countDuplicateRows(table.rows);

  const totalCells = rowCount * columnCount;
  return {
    source,
    rowCount,
    columnCount,
    duplicateRowCount,
    totalCells,
    missingCellCount,
    missingPct: totalCells === 0 ? 0 : (missingCellCount / totalCells) * 100,
    columns,
    issues,
    rules: {
      missingTokens: [...MISSING_TOKENS],
      typeThreshold: TYPE_THRESHOLD,
      engineVersion: ENGINE_VERSION,
    },
  };
}

function profileColumn(rows: readonly Cell[][], header: ColumnHeader, rowCount: number): ColumnProfile {
  const col = header.index;
  const kindCounts = emptyKindCounts();
  // Kind of each row's value, so the second pass doesn't re-classify.
  const kinds = new Uint8Array(rowCount);
  // Keeps first-seen order, which gives the examples.
  const counts = new ValueCounter();
  let missingCount = 0;
  // Date range is collected while classifying, so dates are parsed once.
  // Only date-kind values reach onDate, and only those count toward a
  // date column, so this equals the range of the conforming values.
  let dateMin = Infinity;
  let dateMax = -Infinity;
  let dateCount = 0;
  let dateHasTime = false;
  const onDate = (parsed: ParsedDate) => {
    dateCount++;
    if (parsed.ms < dateMin) dateMin = parsed.ms;
    if (parsed.ms > dateMax) dateMax = parsed.ms;
    if (parsed.hasTime) dateHasTime = true;
  };

  for (let r = 0; r < rowCount; r++) {
    const value = rows[r][col];
    if (value === null || isMissing(value)) {
      kinds[r] = MISSING_CODE;
      missingCount++;
      continue;
    }
    const kind = classifyValue(value, onDate);
    kinds[r] = KINDS.indexOf(kind);
    kindCounts[kind]++;
    counts.add(String(value));
  }

  const uniqueCount = counts.size;
  const { type, conformingCount } = inferColumnType(kindCounts, uniqueCount);

  // Second pass: values for stats, and samples of values that don't fit.
  const numbers: number[] = [];
  // A small array, not a Set: at most a few entries, compared with ===.
  const nonConforming: string[] = [];

  for (let r = 0; r < rowCount; r++) {
    if (kinds[r] === MISSING_CODE) continue;
    const kind = KINDS[kinds[r]];
    const value = rows[r][col] as Exclude<Cell, null>;
    if (!conformsTo(kind, type)) {
      if (nonConforming.length < NON_CONFORMING_EXAMPLES_LIMIT) {
        const text = String(value);
        if (!nonConforming.includes(text)) nonConforming.push(text);
      }
      continue;
    }
    if (type === "integer" || type === "float") {
      numbers.push(typeof value === "number" ? value : Number(String(value).trim()));
    }
  }

  let stats: ColumnProfile["stats"] = null;
  if (type === "integer" || type === "float") {
    stats = numericStats(numbers);
  } else if (type === "date" && dateCount > 0) {
    stats = {
      kind: "date",
      count: dateCount,
      min: formatIsoDate(dateMin, dateHasTime),
      max: formatIsoDate(dateMax, dateHasTime),
    } satisfies DateStats;
  }

  const nonMissingCount = rowCount - missingCount;
  const forDisplay = (entries: { value: string; count: number }[]) =>
    entries.map((e) => ({ value: truncateForDisplay(e.value), count: e.count }));

  return {
    name: header.name,
    originalName: header.originalName,
    index: header.index,
    type,
    missingCount,
    missingPct: rowCount === 0 ? 0 : (missingCount / rowCount) * 100,
    nonMissingCount,
    uniqueCount,
    kindCounts,
    conformingCount,
    nonConformingExamples: nonConforming.map(truncateForDisplay),
    examples: counts.keys().slice(0, EXAMPLES_LIMIT).map(truncateForDisplay),
    stats,
    topValues:
      type === "categorical" || type === "boolean"
        ? forDisplay(rankValueCounts(counts.entries(), TOP_VALUES_LIMIT))
        : null,
    valueCounts:
      uniqueCount > 0 && uniqueCount <= VALUE_COUNTS_MAX_DISTINCT
        ? forDisplay(rankValueCounts(counts.entries()))
        : null,
  };
}

/**
 * Rows that exactly repeat an earlier row; missing values compare equal,
 * and the JSON number 1 differs from the string "1".
 *
 * Memory-light but exact: each row gets a 53-bit hash, and only rows that
 * share a hash with another row are compared cell by cell.
 * A hash collision can only cost time, never change the count.
 * `hashRow` is injectable so tests can force collisions.
 */
export function countDuplicateRows(
  rows: readonly Cell[][],
  hashRow: (row: readonly Cell[]) => number = hashCells,
): number {
  const n = rows.length;
  const hashes = new Float64Array(n);
  for (let i = 0; i < n; i++) hashes[i] = hashRow(rows[i]);

  // Find hashes that occur more than once. Sorting a plain copy uses the
  // engine's fast native numeric sort (no comparator).
  const sorted = hashes.slice().sort();
  const repeated = new Set<number>();
  for (let i = 1; i < n; i++) if (sorted[i] === sorted[i - 1]) repeated.add(sorted[i]);
  if (repeated.size === 0) return 0;

  // Only rows with a repeated hash can be duplicates. Walk them in row order
  // and compare against the distinct rows already seen with that hash.
  let duplicates = 0;
  const groups = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const h = hashes[i];
    if (!repeated.has(h)) continue;
    const seen = groups.get(h);
    if (seen === undefined) groups.set(h, [i]);
    else if (seen.some((d) => rowsEqual(rows[d], rows[i]))) duplicates++;
    else seen.push(i);
  }
  return duplicates;
}

function rowsEqual(a: readonly Cell[], b: readonly Cell[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (x === y) continue;
    if (isMissing(x) && isMissing(y)) continue;
    return false;
  }
  return true;
}

/**
 * 53-bit hash of a row (cyrb53-style, two 32-bit lanes). Each cell is fed
 * as a type tag plus its contents, with string lengths included so cell
 * boundaries matter (["a,b", "c"] and ["a", "b,c"] hash differently).
 * Allocates nothing for string cells.
 */
function hashCells(row: readonly Cell[]): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  const feed = (code: number) => {
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  };
  for (const cell of row) {
    if (isMissing(cell)) {
      feed(0);
      continue;
    }
    if (typeof cell === "string") {
      feed(1);
      feed(cell.length);
      for (let i = 0; i < cell.length; i++) feed(cell.charCodeAt(i));
    } else if (typeof cell === "number") {
      const s = String(cell);
      feed(2);
      feed(s.length);
      for (let i = 0; i < s.length; i++) feed(s.charCodeAt(i));
    } else {
      feed(cell ? 4 : 3);
    }
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** Truncate by code points (never splits an emoji) and mark with an ellipsis. */
export function truncateForDisplay(value: string): string {
  if (value.length <= DISPLAY_VALUE_MAX_CHARS) return value;
  const chars = Array.from(value);
  if (chars.length <= DISPLAY_VALUE_MAX_CHARS) return value;
  return `${chars.slice(0, DISPLAY_VALUE_MAX_CHARS).join("")}…`;
}
