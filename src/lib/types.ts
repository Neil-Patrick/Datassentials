/**
 * Shared types for the analysis engine. Pure data: everything here must be
 * structured-cloneable so it can cross the Web Worker boundary.
 */

// ---------------------------------------------------------------------------
// Parsed data
// ---------------------------------------------------------------------------

/** One cell. CSV/TSV cells are always strings; JSON keeps native primitives. */
export type Cell = string | number | boolean | null;

export type SourceFormat = "csv" | "tsv" | "json";

export interface ColumnHeader {
  /** Unique, non-blank name used everywhere in the profile and report. */
  name: string;
  /** Header exactly as it appeared in the file (may be blank or duplicated). */
  originalName: string;
  /** 0-based position in the file. */
  index: number;
}

/** Normalized table. Every row has exactly `columns.length` cells. */
export interface Table {
  columns: ColumnHeader[];
  rows: Cell[][];
}

export type ParseIssueCode =
  | "blank_header"
  | "duplicate_header"
  | "short_rows"
  | "long_rows"
  | "nested_values"
  | "delimited_parse_warning";

/** Something about the file's structure the user should know about. */
export interface ParseIssue {
  code: ParseIssueCode;
  /** Plain-language description. Never contains cell values. */
  message: string;
  /** How many rows, columns, or cells are affected. */
  count: number;
  /** First few affected data rows, 1-based. */
  sampleRows?: number[];
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

/** What a single non-missing value looks like. */
export type ValueKind = "boolean" | "integer" | "float" | "date" | "string";

/** Inferred type of a whole column. `empty` means every value is missing. */
export type ColumnType =
  | "integer"
  | "float"
  | "boolean"
  | "date"
  | "categorical"
  | "text"
  | "mixed"
  | "empty";

export interface NumericStats {
  kind: "numeric";
  /** Number of values the stats were computed over. */
  count: number;
  min: number;
  max: number;
  mean: number;
  /** Exact median. */
  median: number;
  /** Sample standard deviation (n - 1). `null` when count < 2. */
  std: number | null;
}

export interface DateStats {
  kind: "date";
  count: number;
  /** ISO 8601 strings. */
  min: string;
  max: string;
}

export interface ValueCount {
  value: string;
  count: number;
}

export interface ColumnProfile {
  name: string;
  originalName: string;
  index: number;
  type: ColumnType;
  missingCount: number;
  /** Percent of rowCount (0-100), unrounded. 0 when there are no rows. */
  missingPct: number;
  nonMissingCount: number;
  /** Distinct non-missing raw values. */
  uniqueCount: number;
  /** How many non-missing values look like each kind. */
  kindCounts: Record<ValueKind, number>;
  /** Non-missing values that match `type`. */
  conformingCount: number;
  /** A few values that do not match `type`, truncated for display. */
  nonConformingExamples: string[];
  /** First few distinct non-missing values, truncated for display. */
  examples: string[];
  /** Numeric stats for integer/float, date stats for date, otherwise null. */
  stats: NumericStats | DateStats | null;
  /** Most frequent values, for categorical and boolean columns. */
  topValues: ValueCount[] | null;
  /** Full value counts for low-cardinality columns of any type, else null. */
  valueCounts: ValueCount[] | null;
}

export interface DatasetSource {
  fileName: string;
  format: SourceFormat;
  sizeBytes: number;
  /** Delimiter used for CSV/TSV; null for JSON. */
  delimiter: string | null;
}

/** The rules the profile was computed with, echoed into exports. */
export interface ProfileRules {
  missingTokens: string[];
  typeThreshold: number;
  engineVersion: string;
}

export interface DatasetProfile {
  source: DatasetSource;
  rowCount: number;
  columnCount: number;
  /** Rows that exactly repeat an earlier row (pandas `duplicated().sum()`). */
  duplicateRowCount: number;
  totalCells: number;
  missingCellCount: number;
  /** Percent of totalCells (0-100), unrounded. 0 when there are no cells. */
  missingPct: number;
  columns: ColumnProfile[];
  issues: ParseIssue[];
  rules: ProfileRules;
}

// ---------------------------------------------------------------------------
// Requirements and fit report (implemented on Day 2)
// ---------------------------------------------------------------------------

/** What the user needs from the dataset. Every field is optional. */
export interface Requirements {
  minRows?: number;
  requiredColumns?: string[];
  expectedTypes?: { column: string; type: ColumnType }[];
  /** Max percent (0-100) of missing cells across the whole dataset. */
  maxMissingPctOverall?: number;
  /** Max percent (0-100) of missing values, applied to every column. */
  maxMissingPctPerColumn?: number;
  /** Imbalance ratio = most frequent class count / least frequent class count. */
  target?: { column: string; maxImbalanceRatio: number };
  /** Undefined means duplicates are not checked. */
  allowDuplicates?: boolean;
}

export type CheckStatus = "pass" | "warn" | "fail";

export interface CheckResult {
  id: string;
  label: string;
  status: CheckStatus;
  /** Plain-language explanation of the result. */
  reason: string;
  column?: string;
  actual?: number | string;
  expected?: number | string;
}

/** Any fail gives does_not_fit; otherwise any warn gives fits_with_warnings. */
export type Verdict = "fits" | "fits_with_warnings" | "does_not_fit";

export interface FitReport {
  verdict: Verdict;
  checks: CheckResult[];
  requirements: Requirements;
  profileSummary: Pick<DatasetProfile, "source" | "rowCount" | "columnCount">;
  /** ISO timestamp supplied by the caller, so evaluation stays deterministic. */
  generatedAt: string;
}
