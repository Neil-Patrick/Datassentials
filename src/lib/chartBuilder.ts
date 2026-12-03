/**
 * The "Make a chart" builder's rules, as pure functions: which columns fit
 * which chart, and how the user's choices become a chart query. The UI
 * lists only fitting columns, and greys out a chart type none fit.
 */

import { looksLikeId, PARTS_LIMIT, type Aggregate, type ChartForm, type ChartQuery, type TimeUnit } from "./charts";
import type { ColumnType } from "./types";

export type BuilderType = "bar" | "parts" | "pie" | "histogram" | "line" | "scatter" | "pivot";

/** In the order the chart type list shows them. */
export const BUILDER_TYPES: BuilderType[] = ["bar", "parts", "pie", "histogram", "line", "scatter", "pivot"];

/** What a column can be used as. Text, mixed and empty columns fit no chart. */
export type ColumnRole = "number" | "category" | "date";

export function columnRole(type: ColumnType): ColumnRole | null {
  switch (type) {
    case "integer":
    case "float":
      return "number";
    case "boolean":
    case "categorical":
      return "category";
    case "date":
      return "date";
    default:
      return null;
  }
}

export interface BuilderColumns {
  number: string[];
  category: string[];
  date: string[];
}

/**
 * Columns grouped by role, in file order, except that ID-like number
 * columns go last so they are never the default pick.
 */
export function columnsByRole(
  columns: { name: string; type: ColumnType; uniqueCount: number; nonMissingCount: number }[],
): BuilderColumns {
  const out: BuilderColumns = { number: [], category: [], date: [] };
  const ids: string[] = [];
  for (const c of columns) {
    const role = columnRole(c.type);
    if (role === "number" && looksLikeId(c)) ids.push(c.name);
    else if (role) out[role].push(c.name);
  }
  out.number.push(...ids);
  return out;
}

/**
 * Why a chart type can't be made from these columns, or null if it can.
 * The reason keys match copy.visualize.needs.
 */
export type MissingNeed = "number" | "category" | "date" | "twoNumbers" | "twoCategories";

export function missingNeed(type: BuilderType, cols: BuilderColumns): MissingNeed | null {
  switch (type) {
    case "bar":
    case "parts":
    case "pie":
      return cols.category.length > 0 ? null : "category";
    case "histogram":
      return cols.number.length > 0 ? null : "number";
    case "line":
      return cols.date.length > 0 ? null : "date";
    case "scatter":
      return cols.number.length > 1 ? null : "twoNumbers";
    case "pivot":
      return cols.category.length > 1 ? null : "twoCategories";
  }
}

/**
 * The builder's raw choices. Fields hold whatever the user last picked;
 * resolveDraft swaps any that no longer fit the chart type for a default,
 * so switching type never leaves an invalid pick behind.
 */
export interface BuilderDraft {
  type: BuilderType;
  /** Column, Group by, Date column, Across (x), or Rows. */
  first: string;
  /** Up (y) or Columns. */
  second: string;
  aggregate: Aggregate;
  /** Of column (for Total and Average). */
  value: string;
  unit: TimeUnit | "auto";
}

/** The columns each field of a chart type may use (empty: the field isn't shown). */
export function fieldOptions(type: BuilderType, cols: BuilderColumns) {
  switch (type) {
    case "bar":
    case "parts":
    case "pie":
    case "pivot":
      return { first: cols.category, second: type === "pivot" ? cols.category : [] };
    case "histogram":
      return { first: cols.number, second: [] };
    case "scatter":
      return { first: cols.number, second: cols.number };
    case "line":
      return { first: cols.date, second: [] };
  }
}

/** Bar and line can total or average a number column, when there is one. */
export function canAggregate(type: BuilderType, cols: BuilderColumns): boolean {
  return (type === "bar" || type === "line") && cols.number.length > 0;
}

/** The draft with every field set to something valid for its chart type. */
export function resolveDraft(draft: BuilderDraft, cols: BuilderColumns): BuilderDraft {
  const { first: firstOptions, second: secondOptions } = fieldOptions(draft.type, cols);
  const pick = (value: string, options: string[], fallback = 0) =>
    options.includes(value) ? value : (options[Math.min(fallback, options.length - 1)] ?? "");
  const first = pick(draft.first, firstOptions);
  // Two-column charts default to two different columns.
  const second = pick(draft.second, secondOptions, secondOptions[0] === first ? 1 : 0);
  const aggregate = canAggregate(draft.type, cols) ? draft.aggregate : "count";
  const value = aggregate === "count" ? draft.value : pick(draft.value, cols.number);
  return { ...draft, first, second, aggregate, value };
}

export type BuildResult = { ok: true; form: ChartForm; query: ChartQuery } | { ok: false; error: "sameColumns" };

/** The chart form and query for a resolved draft. */
export function buildQuery(draft: BuilderDraft): BuildResult {
  const { first, second, aggregate, value } = draft;
  switch (draft.type) {
    case "bar":
      return aggregate === "count"
        ? { ok: true, form: "bar", query: { kind: "categories", column: first } }
        : { ok: true, form: "bar", query: { kind: "groups", group: first, aggregate, value } };
    case "parts":
    case "pie":
      return { ok: true, form: draft.type, query: { kind: "categories", column: first, limit: PARTS_LIMIT } };
    case "histogram":
      return { ok: true, form: "histogram", query: { kind: "histogram", column: first } };
    case "line":
      return {
        ok: true,
        form: "line",
        query:
          aggregate === "count"
            ? { kind: "timeSeries", date: first, unit: draft.unit, aggregate }
            : { kind: "timeSeries", date: first, unit: draft.unit, aggregate, value },
      };
    case "scatter":
      if (first === second) return { ok: false, error: "sameColumns" };
      return { ok: true, form: "scatter", query: { kind: "scatter", x: first, y: second } };
    case "pivot":
      if (first === second) return { ok: false, error: "sameColumns" };
      return { ok: true, form: "pivot", query: { kind: "crosstab", rows: first, columns: second } };
  }
}
