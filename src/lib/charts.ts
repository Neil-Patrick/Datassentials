import { ValueCounter } from "./counter";
import { parseIsoDate } from "./dates";
import { classifyValue } from "./infer";
import { isMissing } from "./missing";
import { truncateForDisplay } from "./profile";
import { rankValueCounts } from "./stats";
import type { Cell, ColumnType, DatasetProfile, Table } from "./types";

/**
 * Chart data: small aggregates computed from the parsed table, inside the
 * Web Worker. Only these results reach the page, never the rows (scatter
 * plots are the one exception: they carry numeric x/y pairs, sampled above
 * SCATTER_MAX_POINTS and always labelled as a sample).
 *
 * Every function is pure and deterministic. Values are read per cell, the
 * same way the profile reads them:
 * - missing cells (see missing.ts) are skipped and counted as `missing`
 * - "numeric" means a value classifyValue calls integer or float
 * - "date" means a value parseIsoDate accepts (dates.ts)
 * - categories use the value's text exactly (String(value)), like the
 *   profile's value counts; labels are truncated for display only
 * Values of the wrong kind for a chart are skipped and counted as `skipped`.
 */

// ---------------------------------------------------------------------------
// Limits (documented here, the only place they are set)
// ---------------------------------------------------------------------------

/** Most bars a histogram gets from Sturges' rule. */
export const HISTOGRAM_MAX_BINS = 30;
/** Default number of categories shown before the rest become "Other". */
export const CATEGORY_LIMIT = 12;
/**
 * Pie and part-to-whole bar: at most this many named parts, then "Other".
 * Four, because the chart palette has four validated hues that stay clear
 * of the brand magenta and the pass/warn/fail colours.
 */
export const PARTS_LIMIT = 4;
/** Most groups in a grouped bar chart; the rest are left out and counted. */
export const GROUP_LIMIT = 20;
/** Most row and column categories in a pivot table. */
export const CROSSTAB_LIMIT = 12;
/** Above this many points, a scatter plot shows a deterministic random sample. */
export const SCATTER_MAX_POINTS = 2000;
/** An integer column this distinct (share of non-missing values) is treated as an ID: no suggested chart. */
export const ID_DISTINCT_RATIO = 0.95;
/** Most periods in a time series; a finer unit that exceeds it is coarsened. */
export const TIME_SERIES_MAX_PERIODS = 400;

// ---------------------------------------------------------------------------
// Queries and results (structured-cloneable: they cross the worker boundary)
// ---------------------------------------------------------------------------

export type Aggregate = "count" | "sum" | "mean";
export type TimeUnit = "day" | "month" | "year";

export type ChartQuery =
  | { kind: "histogram"; column: string }
  | { kind: "categories"; column: string; limit?: number }
  | { kind: "groups"; group: string; aggregate: Aggregate; value?: string; limit?: number }
  | { kind: "timeSeries"; date: string; unit: TimeUnit | "auto"; aggregate: Aggregate; value?: string }
  | { kind: "crosstab"; rows: string; columns: string; limit?: number }
  | { kind: "scatter"; x: string; y: string; maxPoints?: number };

/** Rows that could not be used, so every chart can say what it leaves out. */
export interface Coverage {
  /** Rows whose value(s) went into the chart. */
  used: number;
  /** Rows with a missing value in a column the chart needs. */
  missing: number;
  /** Rows with a value of the wrong kind (e.g. text in a histogram). */
  skipped: number;
}

export interface HistogramResult {
  kind: "histogram";
  column: string;
  /** Equal-width bins; `end` is exclusive except for the last bin. */
  bins: { start: number; end: number; count: number }[];
  coverage: Coverage;
}

export interface CategoriesResult {
  kind: "categories";
  column: string;
  /** Most frequent first; ties in code-unit order of the value. */
  items: { label: string; count: number }[];
  /** Everything after the limit, combined. null when nothing was left out. */
  other: { count: number; categories: number } | null;
  coverage: Coverage;
}

export interface GroupsResult {
  kind: "groups";
  group: string;
  aggregate: Aggregate;
  value: string | null;
  /** Largest groups (by row count) first. `value` is null for a mean over no rows. */
  items: { label: string; value: number | null; rows: number }[];
  /** Groups beyond the limit, left out of the chart. */
  omittedGroups: number;
  coverage: Coverage;
}

export interface TimeSeriesResult {
  kind: "timeSeries";
  date: string;
  /** The unit actually used (auto resolves; too many periods coarsen). */
  unit: TimeUnit;
  aggregate: Aggregate;
  value: string | null;
  /** Every period from the first to the last, including empty ones. */
  points: { period: string; value: number | null; rows: number }[];
  coverage: Coverage;
}

export interface CrosstabResult {
  kind: "crosstab";
  rows: string;
  columns: string;
  rowLabels: string[];
  columnLabels: string[];
  /** counts[r][c]: rows with rowLabels[r] and columnLabels[c]. */
  counts: number[][];
  /** Rows whose category in either column was beyond the limit. */
  omittedRows: number;
  coverage: Coverage;
}

export interface ScatterResult {
  kind: "scatter";
  x: string;
  y: string;
  points: [number, number][];
  /** True when `points` is a sample of `coverage.used` rows. */
  sampled: boolean;
  coverage: Coverage;
}

export type ChartResult =
  HistogramResult | CategoriesResult | GroupsResult | TimeSeriesResult | CrosstabResult | ScatterResult;

/** A query the table cannot answer. The message names columns only, never values. */
export class ChartError extends Error {}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export function runChartQuery(table: Table, query: ChartQuery): ChartResult {
  switch (query.kind) {
    case "histogram":
      return histogram(table, query.column);
    case "categories":
      return categories(table, query.column, query.limit);
    case "groups":
      return groups(table, query.group, query.aggregate, query.value, query.limit);
    case "timeSeries":
      return timeSeries(table, query.date, query.unit, query.aggregate, query.value);
    case "crosstab":
      return crosstab(table, query.rows, query.columns, query.limit);
    case "scatter":
      return scatter(table, query.x, query.y, query.maxPoints);
    default:
      // Unreachable for typed callers; guards messages from elsewhere.
      throw new ChartError("This kind of chart is not supported.");
  }
}

// ---------------------------------------------------------------------------
// Cell readers
// ---------------------------------------------------------------------------

function columnIndex(table: Table, name: string): number {
  const column = table.columns.find((c) => c.name === name);
  if (!column) throw new ChartError(`There is no column named "${name}".`);
  return column.index;
}

const MISSING = Symbol("missing");
const SKIPPED = Symbol("skipped");
type Read<T> = T | typeof MISSING | typeof SKIPPED;

function readNumber(value: Cell): Read<number> {
  if (isMissing(value)) return MISSING;
  const v = value as Exclude<Cell, null>;
  const kind = classifyValue(v);
  if (kind !== "integer" && kind !== "float") return SKIPPED;
  return typeof v === "number" ? v : Number(String(v).trim());
}

function readDate(value: Cell): Read<number> {
  if (isMissing(value)) return MISSING;
  const parsed = typeof value === "string" ? parseIsoDate(value.trim()) : null;
  return parsed === null ? SKIPPED : parsed.ms;
}

function readCategory(value: Cell): Read<string> {
  return isMissing(value) ? MISSING : String(value);
}

function emptyCoverage(): Coverage {
  return { used: 0, missing: 0, skipped: 0 };
}

/** Counts a read that failed; returns true when the value is usable. */
function tally<T>(coverage: Coverage, value: Read<T>): value is T {
  if (value === MISSING) {
    coverage.missing++;
    return false;
  }
  if (value === SKIPPED) {
    coverage.skipped++;
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Histogram
// ---------------------------------------------------------------------------

/**
 * Bin rule:
 * 1. Integers spanning at most HISTOGRAM_MAX_BINS values get one bin per
 *    integer (a bar for 1, 2, 3 ... reads better than 1-1.5, 1.5-2).
 * 2. Otherwise Sturges' rule, ceil(log2 n) + 1 bins (at most
 *    HISTOGRAM_MAX_BINS), with the width rounded up to a "nice" step
 *    (1, 2, 2.5 or 5 times a power of ten) and the first edge snapped down
 *    to a multiple of it, so edges read as round numbers.
 * 3. One distinct value gives one bin from that value to itself.
 */
export function histogram(table: Table, column: string): HistogramResult {
  const col = columnIndex(table, column);
  const coverage = emptyCoverage();
  const values: number[] = [];
  let min = Infinity;
  let max = -Infinity;
  let allIntegers = true;
  for (const row of table.rows) {
    const v = readNumber(row[col]);
    if (!tally(coverage, v)) continue;
    values.push(v);
    if (v < min) min = v;
    if (v > max) max = v;
    if (!Number.isInteger(v)) allIntegers = false;
  }
  coverage.used = values.length;
  if (values.length === 0) return { kind: "histogram", column, bins: [], coverage };
  if (min === max)
    return { kind: "histogram", column, bins: [{ start: min, end: max, count: values.length }], coverage };

  let start: number;
  let step: number;
  let binCount: number;
  if (allIntegers && max - min + 1 <= HISTOGRAM_MAX_BINS) {
    start = min;
    step = 1;
    binCount = max - min + 1;
  } else {
    const target = Math.min(HISTOGRAM_MAX_BINS, Math.ceil(Math.log2(values.length)) + 1);
    step = niceStep((max - min) / target);
    start = Math.floor(min / step) * step;
    binCount = Math.max(1, Math.ceil((max - start) / step));
    // max sitting exactly on the last edge still belongs to the last bin.
    if (start + binCount * step < max) binCount++;
  }

  const counts = new Array<number>(binCount).fill(0);
  for (const v of values) {
    const i = Math.min(binCount - 1, Math.floor((v - start) / step));
    counts[i]++;
  }
  const bins = counts.map((count, i) => ({
    start: roundEdge(start + i * step, step),
    end: roundEdge(start + (i + 1) * step, step),
    count,
  }));
  return { kind: "histogram", column, bins, coverage };
}

/** Smallest of 1, 2, 2.5, 5 x 10^k that is at least `raw`. */
export function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 2.5, 5, 10]) {
    if (m * power >= raw) return m * power;
  }
  return 10 * power;
}

/** Removes float noise such as 0.30000000000000004 from bin edges. */
function roundEdge(edge: number, step: number): number {
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 2);
  return Number(edge.toFixed(Math.min(decimals, 12)));
}

// ---------------------------------------------------------------------------
// Categories (bar and pie)
// ---------------------------------------------------------------------------

export function categories(table: Table, column: string, limit = CATEGORY_LIMIT): CategoriesResult {
  const col = columnIndex(table, column);
  const coverage = emptyCoverage();
  const counter = new ValueCounter();
  for (const row of table.rows) {
    const v = readCategory(row[col]);
    if (!tally(coverage, v)) continue;
    counter.add(v);
    coverage.used++;
  }
  const ranked = rankValueCounts(counter.entries());
  const shown = ranked.slice(0, limit);
  const rest = ranked.slice(limit);
  return {
    kind: "categories",
    column,
    items: shown.map((e) => ({ label: truncateForDisplay(e.value), count: e.count })),
    other: rest.length === 0 ? null : { count: rest.reduce((sum, e) => sum + e.count, 0), categories: rest.length },
    coverage,
  };
}

// ---------------------------------------------------------------------------
// Groups (a value aggregated per category)
// ---------------------------------------------------------------------------

/**
 * count: rows per group. sum and mean: of the numeric `value` column.
 * A row is used only when its group is present and, for sum and mean, its
 * value is numeric. Groups are ranked by rows used (ties by label).
 */
export function groups(
  table: Table,
  group: string,
  aggregate: Aggregate,
  value?: string,
  limit = GROUP_LIMIT,
): GroupsResult {
  const g = columnIndex(table, group);
  const v = aggregate === "count" ? -1 : columnIndex(table, requireValue(value, aggregate));
  const coverage = emptyCoverage();
  const rows = new ValueCounter();
  const sums = new Map<string, number>();
  for (const row of table.rows) {
    const key = readCategory(row[g]);
    if (!tally(coverage, key)) continue;
    let x = 0;
    if (v >= 0) {
      const n = readNumber(row[v]);
      if (!tally(coverage, n)) continue;
      x = n;
    }
    rows.add(key);
    sums.set(key, (sums.get(key) ?? 0) + x);
    coverage.used++;
  }
  const ranked = rankValueCounts(rows.entries());
  return {
    kind: "groups",
    group,
    aggregate,
    value: aggregate === "count" ? null : value!,
    items: ranked.slice(0, limit).map((e) => ({
      label: truncateForDisplay(e.value),
      value: aggregateValue(aggregate, e.count, sums.get(e.value) ?? 0),
      rows: e.count,
    })),
    omittedGroups: Math.max(0, ranked.length - limit),
    coverage,
  };
}

function requireValue(value: string | undefined, aggregate: Aggregate): string {
  if (!value) throw new ChartError(`A ${aggregate} needs a numeric column to add up.`);
  return value;
}

function aggregateValue(aggregate: Aggregate, rows: number, sum: number): number | null {
  if (aggregate === "count") return rows;
  if (aggregate === "sum") return sum;
  return rows === 0 ? null : sum / rows;
}

// ---------------------------------------------------------------------------
// Time series
// ---------------------------------------------------------------------------

/**
 * Rows per period, or the sum or mean of a numeric column per period.
 * Periods are UTC calendar days, months or years (dates.ts reads times
 * without a zone as UTC). "auto" picks days when the dates span at most
 * 92 days, months when they span under 120 months, else years. A unit that
 * would give more than TIME_SERIES_MAX_PERIODS periods is coarsened (day to
 * month to year); the result reports the unit used.
 */
export function timeSeries(
  table: Table,
  date: string,
  unit: TimeUnit | "auto",
  aggregate: Aggregate,
  value?: string,
): TimeSeriesResult {
  const d = columnIndex(table, date);
  const v = aggregate === "count" ? -1 : columnIndex(table, requireValue(value, aggregate));
  const coverage = emptyCoverage();
  const used: { ms: number; x: number }[] = [];
  let min = Infinity;
  let max = -Infinity;
  for (const row of table.rows) {
    const ms = readDate(row[d]);
    if (!tally(coverage, ms)) continue;
    let x = 0;
    if (v >= 0) {
      const n = readNumber(row[v]);
      if (!tally(coverage, n)) continue;
      x = n;
    }
    used.push({ ms, x });
    if (ms < min) min = ms;
    if (ms > max) max = ms;
  }
  coverage.used = used.length;
  const base = { kind: "timeSeries" as const, date, aggregate, value: aggregate === "count" ? null : value! };
  if (used.length === 0) return { ...base, unit: unit === "auto" ? "day" : unit, points: [], coverage };

  let resolved: TimeUnit = unit === "auto" ? autoUnit(min, max) : unit;
  while (resolved !== "year" && periodIndex(max, resolved) - periodIndex(min, resolved) + 1 > TIME_SERIES_MAX_PERIODS) {
    resolved = resolved === "day" ? "month" : "year";
  }

  const first = periodIndex(min, resolved);
  const length = periodIndex(max, resolved) - first + 1;
  const rows = new Array<number>(length).fill(0);
  const sums = new Array<number>(length).fill(0);
  for (const { ms, x } of used) {
    const i = periodIndex(ms, resolved) - first;
    rows[i]++;
    sums[i] += x;
  }
  const points = rows.map((n, i) => ({
    period: periodLabel(first + i, resolved),
    value: aggregate === "count" ? n : aggregate === "sum" ? sums[i] : n === 0 ? null : sums[i] / n,
    rows: n,
  }));
  return { ...base, unit: resolved, points, coverage };
}

const DAY_MS = 86_400_000;

function autoUnit(min: number, max: number): TimeUnit {
  const days = (max - min) / DAY_MS;
  if (days <= 92) return "day";
  if (periodIndex(max, "month") - periodIndex(min, "month") < 120) return "month";
  return "year";
}

/** Whole days, months or years since the epoch (UTC). */
function periodIndex(ms: number, unit: TimeUnit): number {
  if (unit === "day") return Math.floor(ms / DAY_MS);
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  return unit === "year" ? year : year * 12 + date.getUTCMonth();
}

function periodLabel(index: number, unit: TimeUnit): string {
  if (unit === "year") return String(index).padStart(4, "0");
  if (unit === "month") {
    const year = Math.floor(index / 12);
    return `${String(year).padStart(4, "0")}-${String((index % 12) + 1).padStart(2, "0")}`;
  }
  return new Date(index * DAY_MS).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Crosstab (pivot table of counts)
// ---------------------------------------------------------------------------

/**
 * Row counts for each pair of categories. Each axis keeps its `limit` most
 * frequent categories (counted over rows where both are present); rows in
 * a category beyond the limit are left out and counted in omittedRows.
 */
export function crosstab(table: Table, rows: string, columns: string, limit = CROSSTAB_LIMIT): CrosstabResult {
  const r = columnIndex(table, rows);
  const c = columnIndex(table, columns);
  const coverage = emptyCoverage();
  const pairs: [string, string][] = [];
  const rowCounts = new ValueCounter();
  const colCounts = new ValueCounter();
  for (const row of table.rows) {
    const a = readCategory(row[r]);
    const b = readCategory(row[c]);
    if (a === MISSING || b === MISSING) {
      coverage.missing++;
      continue;
    }
    pairs.push([a as string, b as string]);
    rowCounts.add(a as string);
    colCounts.add(b as string);
  }
  const rowKeys = rankValueCounts(rowCounts.entries(), limit).map((e) => e.value);
  const colKeys = rankValueCounts(colCounts.entries(), limit).map((e) => e.value);
  const rowAt = new Map(rowKeys.map((k, i) => [k, i]));
  const colAt = new Map(colKeys.map((k, i) => [k, i]));
  const counts = rowKeys.map(() => new Array<number>(colKeys.length).fill(0));
  let omittedRows = 0;
  for (const [a, b] of pairs) {
    const i = rowAt.get(a);
    const j = colAt.get(b);
    if (i === undefined || j === undefined) {
      omittedRows++;
      continue;
    }
    counts[i][j]++;
    coverage.used++;
  }
  return {
    kind: "crosstab",
    rows,
    columns,
    rowLabels: rowKeys.map(truncateForDisplay),
    columnLabels: colKeys.map(truncateForDisplay),
    counts,
    omittedRows,
    coverage,
  };
}

// ---------------------------------------------------------------------------
// Scatter
// ---------------------------------------------------------------------------

/**
 * Numeric x/y pairs. Above `maxPoints` usable rows, a random sample of
 * exactly `maxPoints` is drawn with a fixed seed (reservoir sampling), so
 * the same file always gives the same picture; the result says it is a
 * sample. Points keep the file's row order.
 */
export function scatter(table: Table, x: string, y: string, maxPoints = SCATTER_MAX_POINTS): ScatterResult {
  const xi = columnIndex(table, x);
  const yi = columnIndex(table, y);
  const coverage = emptyCoverage();
  const random = mulberry32(0x5eed);
  const sample: { row: number; point: [number, number] }[] = [];
  let seen = 0;
  table.rows.forEach((row, index) => {
    const a = readNumber(row[xi]);
    const b = readNumber(row[yi]);
    if (a === MISSING || b === MISSING) return void coverage.missing++;
    if (a === SKIPPED || b === SKIPPED) return void coverage.skipped++;
    seen++;
    if (sample.length < maxPoints) {
      sample.push({ row: index, point: [a, b] });
    } else {
      const j = Math.floor(random() * seen);
      if (j < maxPoints) sample[j] = { row: index, point: [a, b] };
    }
  });
  coverage.used = seen;
  sample.sort((p, q) => p.row - q.row);
  return { kind: "scatter", x, y, points: sample.map((s) => s.point), sampled: seen > maxPoints, coverage };
}

/** Small seeded PRNG (public-domain mulberry32): same seed, same sequence. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Suggestions
// ---------------------------------------------------------------------------

export type ChartForm = "histogram" | "bar" | "parts" | "pie" | "line" | "scatter" | "pivot";

export interface ChartSuggestion {
  form: ChartForm;
  query: ChartQuery;
}

/**
 * An integer column where at least ID_DISTINCT_RATIO of the values differ:
 * most likely an ID, whose histogram or average says nothing.
 */
export function looksLikeId(c: { type: ColumnType; uniqueCount: number; nonMissingCount: number }): boolean {
  return c.type === "integer" && c.uniqueCount >= c.nonMissingCount * ID_DISTINCT_RATIO;
}

/**
 * One default chart per column, from its inferred type, in column order:
 * - integer and float: histogram, except an integer column where at least
 *   ID_DISTINCT_RATIO of the values are different (most likely an ID, whose
 *   histogram says nothing; a few duplicate rows don't make it less so)
 * - boolean, or categorical with at most PARTS_LIMIT values: a
 *   part-to-whole bar (easier to compare than pie angles; the builder
 *   still offers a pie)
 * - other categorical: bar
 * - date: line of rows per period
 * - text, mixed, empty, or a single distinct value: none
 */
export function suggestCharts(profile: DatasetProfile): ChartSuggestion[] {
  const out: ChartSuggestion[] = [];
  for (const c of profile.columns) {
    if (c.uniqueCount < 2) continue;
    switch (c.type) {
      case "integer":
      case "float":
        if (looksLikeId(c)) break;
        out.push({ form: "histogram", query: { kind: "histogram", column: c.name } });
        break;
      case "boolean":
      case "categorical":
        out.push(
          c.type === "boolean" || c.uniqueCount <= PARTS_LIMIT
            ? { form: "parts", query: { kind: "categories", column: c.name, limit: PARTS_LIMIT } }
            : { form: "bar", query: { kind: "categories", column: c.name } },
        );
        break;
      case "date":
        out.push({ form: "line", query: { kind: "timeSeries", date: c.name, unit: "auto", aggregate: "count" } });
        break;
    }
  }
  return out;
}
