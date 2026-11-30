import { formatCount, formatNumber, formatPercent } from "./format";
import type {
  CheckResult,
  CheckStatus,
  ColumnProfile,
  ColumnType,
  DatasetProfile,
  FitReport,
  Requirements,
  Verdict,
} from "./types";

/**
 * Fit evaluation: profile + requirements in, report out. Pure and
 * deterministic (the timestamp is passed in). Never reads dataset rows, only
 * the profile.
 *
 * Rules
 * - Verdict: any fail -> does_not_fit; otherwise any warn -> fits_with_warnings.
 * - Unset requirements are not checked.
 * - Column names match exactly; a match that only ignores upper/lower case
 *   is a warn, and several such matches are a fail (ambiguous).
 * - Expected types: Decimal accepts Integer, Text accepts Categorical.
 *   Expecting Categorical but getting Text is a warn. A matching type with
 *   some values that don't fit it is a warn.
 * - Target balance: ratio = most frequent class / least frequent class,
 *   over non-missing values. Fails with one class or more than 50 classes.
 * - Any parse issue adds one "File structure" warn.
 * - No "close to the limit" warnings: limits are pass or fail.
 */

const CHECK_LABELS = {
  minRows: "Minimum rows",
  requiredColumn: (name: string) => `Required column: ${name}`,
  expectedType: (name: string) => `Type of ${name}`,
  missingOverall: "Missing values overall",
  missingPerColumn: "Missing values per column",
  target: (name: string) => `Class balance of ${name}`,
  duplicates: "Duplicate rows",
  fileStructure: "File structure",
};

/** Display names of column types. Shared by reasons and exports. */
export const TYPE_NAMES: Record<ColumnType, string> = {
  integer: "Integer",
  float: "Decimal",
  boolean: "Boolean",
  date: "Date",
  categorical: "Categorical",
  text: "Text",
  mixed: "Mixed",
  empty: "Empty (all missing)",
};

const MAX_LISTED_COLUMNS = 5;

export type RequirementKey =
  | "minRows"
  | "requiredColumns"
  | "expectedTypes"
  | "maxMissingPctOverall"
  | "maxMissingPctPerColumn"
  | "target"
  | "duplicates";

/** Names of each kind of requirement, in check order. Shared by UI and exports. */
export const REQUIREMENT_LABELS: Record<RequirementKey, string> = {
  minRows: "Minimum rows",
  requiredColumns: "Required columns",
  expectedTypes: "Expected column types",
  maxMissingPctOverall: "Missing values overall",
  maxMissingPctPerColumn: "Missing values per column",
  target: "Target class balance",
  duplicates: "Duplicate rows",
};

function isSet(requirements: Requirements, key: RequirementKey): boolean {
  switch (key) {
    case "minRows":
      return requirements.minRows !== undefined;
    case "requiredColumns":
      return (requirements.requiredColumns?.length ?? 0) > 0;
    case "expectedTypes":
      return (requirements.expectedTypes?.length ?? 0) > 0;
    case "maxMissingPctOverall":
      return requirements.maxMissingPctOverall !== undefined;
    case "maxMissingPctPerColumn":
      return requirements.maxMissingPctPerColumn !== undefined;
    case "target":
      return requirements.target !== undefined;
    case "duplicates":
      return requirements.allowDuplicates === false;
  }
}

/** True when at least one requirement is set, i.e. a report is meaningful. */
export function hasRequirements(requirements: Requirements): boolean {
  return (Object.keys(REQUIREMENT_LABELS) as RequirementKey[]).some((key) => isSet(requirements, key));
}

/** Requirements that were left blank and therefore not checked, in check order. */
export function uncheckedRequirements(requirements: Requirements): RequirementKey[] {
  return (Object.keys(REQUIREMENT_LABELS) as RequirementKey[]).filter((key) => !isSet(requirements, key));
}

/** How many checks have each status. */
export function countByStatus(checks: readonly CheckResult[]): Record<CheckStatus, number> {
  const counts: Record<CheckStatus, number> = { pass: 0, warn: 0, fail: 0 };
  for (const check of checks) counts[check.status]++;
  return counts;
}

export function evaluate(
  profile: DatasetProfile,
  requirements: Requirements,
  generatedAt: string,
): FitReport {
  const checks: CheckResult[] = [];
  const r = requirements;

  if (r.minRows !== undefined) checks.push(checkMinRows(profile, r.minRows));
  for (const name of r.requiredColumns ?? []) checks.push(checkRequiredColumn(profile, name));
  for (const { column, type } of r.expectedTypes ?? []) checks.push(checkExpectedType(profile, column, type));
  if (r.maxMissingPctOverall !== undefined) checks.push(checkMissingOverall(profile, r.maxMissingPctOverall));
  if (r.maxMissingPctPerColumn !== undefined) checks.push(checkMissingPerColumn(profile, r.maxMissingPctPerColumn));
  if (r.target !== undefined) checks.push(checkTarget(profile, r.target.column, r.target.maxImbalanceRatio));
  if (r.allowDuplicates === false) checks.push(checkDuplicates(profile));
  if (profile.issues.length > 0) checks.push(checkFileStructure(profile));

  return {
    verdict: verdictOf(checks),
    checks,
    requirements,
    profileSummary: { source: profile.source, rowCount: profile.rowCount, columnCount: profile.columnCount },
    generatedAt,
  };
}

export function verdictOf(checks: readonly CheckResult[]): Verdict {
  if (checks.some((c) => c.status === "fail")) return "does_not_fit";
  if (checks.some((c) => c.status === "warn")) return "fits_with_warnings";
  return "fits";
}

// ---------------------------------------------------------------------------
// Column lookup
// ---------------------------------------------------------------------------

type Resolved =
  | { kind: "exact"; column: ColumnProfile }
  | { kind: "caseInsensitive"; column: ColumnProfile }
  | { kind: "ambiguous"; names: string[] }
  | { kind: "notFound" };

export function resolveColumn(profile: DatasetProfile, requested: string): Resolved {
  const name = requested.trim();
  const exact = profile.columns.find((c) => c.name === name);
  if (exact) return { kind: "exact", column: exact };
  const lower = name.toLowerCase();
  const loose = profile.columns.filter((c) => c.name.toLowerCase() === lower);
  if (loose.length === 1) return { kind: "caseInsensitive", column: loose[0] };
  if (loose.length > 1) return { kind: "ambiguous", names: loose.map((c) => c.name) };
  return { kind: "notFound" };
}

/** Shared handling for checks that need a column. Returns a result if lookup failed. */
function lookupFailure(id: string, label: string, requested: string, resolved: Resolved): CheckResult | null {
  if (resolved.kind === "notFound") {
    return { id, label, status: "fail", column: requested, reason: `No column named "${requested}" was found.` };
  }
  if (resolved.kind === "ambiguous") {
    return {
      id,
      label,
      status: "fail",
      column: requested,
      reason: `"${requested}" matches several columns when ignoring case (${resolved.names.join(", ")}). Use the exact name.`,
    };
  }
  return null;
}

function caseNote(resolved: Resolved): string {
  return resolved.kind === "caseInsensitive"
    ? ` Matched "${resolved.column.name}" by ignoring upper/lower case.`
    : "";
}

/** Status after accounting for a case-insensitive match (which caps it at warn). */
function withCase(status: CheckStatus, resolved: Resolved): CheckStatus {
  return status === "pass" && resolved.kind === "caseInsensitive" ? "warn" : status;
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

function checkMinRows(profile: DatasetProfile, minRows: number): CheckResult {
  const ok = profile.rowCount >= minRows;
  return {
    id: "min_rows",
    label: CHECK_LABELS.minRows,
    status: ok ? "pass" : "fail",
    actual: profile.rowCount,
    expected: minRows,
    reason: ok
      ? `${formatCount(profile.rowCount)} rows meets the minimum of ${formatCount(minRows)}.`
      : `${formatCount(profile.rowCount)} rows is below the minimum of ${formatCount(minRows)}.`,
  };
}

function checkRequiredColumn(profile: DatasetProfile, requested: string): CheckResult {
  const id = `required_column:${requested}`;
  const label = CHECK_LABELS.requiredColumn(requested);
  const resolved = resolveColumn(profile, requested);
  const failure = lookupFailure(id, label, requested, resolved);
  if (failure) return failure;
  return {
    id,
    label,
    column: requested,
    status: withCase("pass", resolved),
    reason:
      resolved.kind === "exact"
        ? `Column "${requested}" is present.`
        : `Column found as "${(resolved as { column: ColumnProfile }).column.name}" (different upper/lower case).`,
  };
}

function typeMatches(expected: ColumnType, actual: ColumnType): "match" | "warn" | "mismatch" {
  if (expected === actual) return "match";
  if (expected === "float" && actual === "integer") return "match";
  if (expected === "text" && actual === "categorical") return "match";
  if (expected === "categorical" && actual === "text") return "warn";
  return "mismatch";
}

function checkExpectedType(profile: DatasetProfile, requested: string, expected: ColumnType): CheckResult {
  const id = `expected_type:${requested}`;
  const label = CHECK_LABELS.expectedType(requested);
  const resolved = resolveColumn(profile, requested);
  const failure = lookupFailure(id, label, requested, resolved);
  if (failure) return failure;

  const column = (resolved as { column: ColumnProfile }).column;
  const base = { id, label, column: requested, actual: TYPE_NAMES[column.type], expected: TYPE_NAMES[expected] };
  const note = caseNote(resolved);
  const match = typeMatches(expected, column.type);

  if (match === "mismatch") {
    return {
      ...base,
      status: "fail",
      reason: `Expected ${TYPE_NAMES[expected]}, but the column is ${TYPE_NAMES[column.type]}.${note}`,
    };
  }
  if (match === "warn") {
    return {
      ...base,
      status: "warn",
      reason: `Expected Categorical, but the column has many distinct values (${formatCount(column.uniqueCount)}), so it was typed Text.${note}`,
    };
  }

  const nonFitting = column.nonMissingCount - column.conformingCount;
  if (nonFitting > 0) {
    return {
      ...base,
      status: "warn",
      reason: `The column is ${TYPE_NAMES[column.type]}, but ${formatCount(nonFitting)} ${
        nonFitting === 1 ? "value doesn't" : "values don't"
      } fit that type.${note}`,
    };
  }
  return {
    ...base,
    status: withCase("pass", resolved),
    reason: `The column is ${TYPE_NAMES[column.type]}, as expected.${note}`,
  };
}

function checkMissingOverall(profile: DatasetProfile, maxPct: number): CheckResult {
  const ok = profile.missingPct <= maxPct;
  return {
    id: "missing_overall",
    label: CHECK_LABELS.missingOverall,
    status: ok ? "pass" : "fail",
    actual: profile.missingPct,
    expected: maxPct,
    reason: `${formatPercent(profile.missingPct)} of all cells are missing (limit ${formatPercent(maxPct)}).`,
  };
}

function checkMissingPerColumn(profile: DatasetProfile, maxPct: number): CheckResult {
  const over = profile.columns.filter((c) => c.missingPct > maxPct);
  const base = { id: "missing_per_column", label: CHECK_LABELS.missingPerColumn, expected: maxPct };
  if (over.length === 0) {
    return {
      ...base,
      status: "pass",
      actual: 0,
      reason: `Every column has at most ${formatPercent(maxPct)} missing values.`,
    };
  }
  const listed = over
    .slice(0, MAX_LISTED_COLUMNS)
    .map((c) => `${c.name} (${formatPercent(c.missingPct)})`)
    .join(", ");
  const more = over.length > MAX_LISTED_COLUMNS ? `, and ${formatCount(over.length - MAX_LISTED_COLUMNS)} more` : "";
  return {
    ...base,
    status: "fail",
    actual: over.length,
    reason: `${formatCount(over.length)} ${over.length === 1 ? "column is" : "columns are"} over the ${formatPercent(
      maxPct,
    )} limit: ${listed}${more}.`,
  };
}

function checkTarget(profile: DatasetProfile, requested: string, maxRatio: number): CheckResult {
  const id = `target_balance:${requested}`;
  const label = CHECK_LABELS.target(requested);
  const resolved = resolveColumn(profile, requested);
  const failure = lookupFailure(id, label, requested, resolved);
  if (failure) return failure;

  const column = (resolved as { column: ColumnProfile }).column;
  const note = caseNote(resolved);
  const base = { id, label, column: requested, expected: maxRatio };

  if (column.nonMissingCount === 0) {
    return { ...base, status: "fail", reason: `The target column has no values.${note}` };
  }
  if (column.valueCounts === null) {
    return {
      ...base,
      status: "fail",
      reason: `The target has ${formatCount(column.uniqueCount)} distinct values, more than 50, so it doesn't look like a class label.${note}`,
    };
  }
  if (column.valueCounts.length < 2) {
    return { ...base, status: "fail", reason: `The target has only one class, so there is nothing to balance.${note}` };
  }

  // valueCounts is sorted by count, highest first.
  const most = column.valueCounts[0];
  const least = column.valueCounts[column.valueCounts.length - 1];
  const ratio = most.count / least.count;
  const summary = `Most common class has ${formatCount(most.count)} rows, least common has ${formatCount(
    least.count,
  )}: ratio ${formatNumber(ratio)} (limit ${formatNumber(maxRatio)}).`;

  if (ratio > maxRatio) {
    return { ...base, actual: ratio, status: "fail", reason: `${summary}${note}` };
  }
  if (column.missingCount > 0) {
    return {
      ...base,
      actual: ratio,
      status: "warn",
      reason: `${summary} ${formatCount(column.missingCount)} ${
        column.missingCount === 1 ? "row has" : "rows have"
      } no target value.${note}`,
    };
  }
  return { ...base, actual: ratio, status: withCase("pass", resolved), reason: `${summary}${note}` };
}

function checkDuplicates(profile: DatasetProfile): CheckResult {
  const n = profile.duplicateRowCount;
  return {
    id: "duplicates",
    label: CHECK_LABELS.duplicates,
    status: n === 0 ? "pass" : "fail",
    actual: n,
    expected: 0,
    reason:
      n === 0
        ? "No duplicate rows."
        : `${formatCount(n)} ${n === 1 ? "row repeats" : "rows repeat"} an earlier row, and duplicates are not allowed.`,
  };
}

function checkFileStructure(profile: DatasetProfile): CheckResult {
  const n = profile.issues.length;
  return {
    id: "file_structure",
    label: CHECK_LABELS.fileStructure,
    status: "warn",
    actual: n,
    reason: `The file has ${n} structure ${n === 1 ? "note" : "notes"} (such as rows with missing or extra values). See the profile for details.`,
  };
}
