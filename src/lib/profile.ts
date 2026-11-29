import { formatIsoDate, parseIsoDate } from "./dates";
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

export function profileTable(
  table: Table,
  source: DatasetSource,
  issues: ParseIssue[] = [],
  onProgress?: (fraction: number) => void,
): DatasetProfile {
  const rowCount = table.rows.length;
  const columnCount = table.columns.length;

  const columns: ColumnProfile[] = [];
  let missingCellCount = 0;
  table.columns.forEach((header, i) => {
    const column = profileColumn(table.rows, header, rowCount);
    missingCellCount += column.missingCount;
    columns.push(column);
    onProgress?.((i + 1) / columnCount);
  });

  const totalCells = rowCount * columnCount;
  return {
    source,
    rowCount,
    columnCount,
    duplicateRowCount: countDuplicateRows(table.rows),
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
  // Insertion order of a Map is first-seen order, which gives the examples.
  const counts = new Map<string, number>();
  let missingCount = 0;

  for (let r = 0; r < rowCount; r++) {
    const value = rows[r][col];
    if (value === null || isMissing(value)) {
      kinds[r] = MISSING_CODE;
      missingCount++;
      continue;
    }
    const kind = classifyValue(value);
    kinds[r] = KINDS.indexOf(kind);
    kindCounts[kind]++;
    const key = String(value);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const uniqueCount = counts.size;
  const { type, conformingCount } = inferColumnType(kindCounts, uniqueCount);

  // Second pass: values for stats, and samples of values that don't fit.
  const numbers: number[] = [];
  let dateMin = Infinity;
  let dateMax = -Infinity;
  let dateCount = 0;
  let dateHasTime = false;
  const nonConforming = new Set<string>();

  for (let r = 0; r < rowCount; r++) {
    if (kinds[r] === MISSING_CODE) continue;
    const kind = KINDS[kinds[r]];
    const value = rows[r][col] as Exclude<Cell, null>;
    if (!conformsTo(kind, type)) {
      if (nonConforming.size < NON_CONFORMING_EXAMPLES_LIMIT) nonConforming.add(String(value));
      continue;
    }
    if (type === "integer" || type === "float") {
      numbers.push(typeof value === "number" ? value : Number(String(value).trim()));
    } else if (type === "date") {
      const parsed = parseIsoDate(String(value).trim())!;
      dateCount++;
      if (parsed.ms < dateMin) dateMin = parsed.ms;
      if (parsed.ms > dateMax) dateMax = parsed.ms;
      if (parsed.hasTime) dateHasTime = true;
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
    nonConformingExamples: Array.from(nonConforming, truncateForDisplay),
    examples: Array.from(counts.keys()).slice(0, EXAMPLES_LIMIT).map(truncateForDisplay),
    stats,
    topValues:
      type === "categorical" || type === "boolean"
        ? forDisplay(rankValueCounts(counts, TOP_VALUES_LIMIT))
        : null,
    valueCounts:
      uniqueCount > 0 && uniqueCount <= VALUE_COUNTS_MAX_DISTINCT
        ? forDisplay(rankValueCounts(counts))
        : null,
  };
}

/** Rows that exactly repeat an earlier row; missing values compare equal. */
export function countDuplicateRows(rows: readonly Cell[][]): number {
  const seen = new Set<string>();
  let duplicates = 0;
  for (const row of rows) {
    const key = JSON.stringify(row.map((cell) => (isMissing(cell) ? null : cell)));
    if (seen.has(key)) duplicates++;
    else seen.add(key);
  }
  return duplicates;
}

/** Truncate by code points (never splits an emoji) and mark with an ellipsis. */
export function truncateForDisplay(value: string): string {
  if (value.length <= DISPLAY_VALUE_MAX_CHARS) return value;
  const chars = Array.from(value);
  if (chars.length <= DISPLAY_VALUE_MAX_CHARS) return value;
  return `${chars.slice(0, DISPLAY_VALUE_MAX_CHARS).join("")}…`;
}
