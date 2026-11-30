import type { ColumnType, Requirements } from "./types";

/**
 * Requirements input: raw form values in, validated Requirements (or field
 * errors) out. Pure; error wording lives in the UI copy, keyed by code.
 *
 * Rules
 * - Blank fields are "not set" and are not checked.
 * - Minimum rows: a whole number >= 0.
 * - Percent limits: a number from 0 to 100; a trailing "%" is allowed.
 *   Decimal point only ("12.5", not "12,5").
 * - Required columns: one name per line; names are trimmed, blank lines
 *   dropped, repeats kept once.
 * - Expected types: rows with both parts blank are ignored; a row needs both
 *   a column and a type; a column can have only one expected type.
 * - Target: column and maximum ratio go together; ratio >= 1
 *   (1 means perfectly balanced).
 * - Duplicates: "any" is not checked, "none" means duplicates fail.
 */

/** Types a user can expect. Mixed and Empty are results, not requirements. */
export const EXPECTABLE_TYPES = ["integer", "float", "boolean", "date", "categorical", "text"] as const;
export type ExpectableType = (typeof EXPECTABLE_TYPES)[number];

export interface ExpectedTypeDraft {
  column: string;
  type: ExpectableType | "";
}

/** Form values exactly as typed. */
export interface RequirementsDraft {
  minRows: string;
  /** One column name per line. */
  requiredColumns: string;
  expectedTypes: ExpectedTypeDraft[];
  maxMissingPctOverall: string;
  maxMissingPctPerColumn: string;
  targetColumn: string;
  maxImbalanceRatio: string;
  duplicates: "any" | "none";
}

export const EMPTY_DRAFT: RequirementsDraft = {
  minRows: "",
  requiredColumns: "",
  expectedTypes: [],
  maxMissingPctOverall: "",
  maxMissingPctPerColumn: "",
  targetColumn: "",
  maxImbalanceRatio: "",
  duplicates: "any",
};

export type FieldKey =
  | "minRows"
  | "maxMissingPctOverall"
  | "maxMissingPctPerColumn"
  | "targetColumn"
  | "maxImbalanceRatio"
  | `expectedTypes.${number}.column`
  | `expectedTypes.${number}.type`;

export type FieldError =
  | { code: "not_a_number" }
  | { code: "not_whole_number" }
  | { code: "below_min"; min: number }
  | { code: "above_max"; max: number }
  | { code: "column_needed" }
  | { code: "type_needed" }
  | { code: "ratio_needed" }
  | { code: "duplicate_column" };

export type ParseResult =
  | { ok: true; requirements: Requirements }
  | { ok: false; errors: Partial<Record<FieldKey, FieldError>> };

const NUMBER_PATTERN = /^[+-]?(\d+\.?\d*|\.\d+)$/;
const WHOLE_PATTERN = /^\+?\d+$/;

export function parseRequirements(draft: RequirementsDraft): ParseResult {
  const errors: Partial<Record<FieldKey, FieldError>> = {};
  const requirements: Requirements = {};

  // Minimum rows
  const minRows = draft.minRows.trim();
  if (minRows !== "") {
    const value = Number(minRows);
    if (!WHOLE_PATTERN.test(minRows)) {
      errors.minRows = NUMBER_PATTERN.test(minRows)
        ? value < 0
          ? { code: "below_min", min: 0 }
          : { code: "not_whole_number" }
        : { code: "not_a_number" };
    } else if (!Number.isSafeInteger(value)) {
      errors.minRows = { code: "above_max", max: Number.MAX_SAFE_INTEGER };
    } else {
      requirements.minRows = value;
    }
  }

  // Required columns
  const required = uniqueNames(draft.requiredColumns.split(/\r?\n/));
  if (required.length > 0) requirements.requiredColumns = required;

  // Expected types
  const expected: { column: string; type: ColumnType }[] = [];
  const seen = new Set<string>();
  draft.expectedTypes.forEach((row, i) => {
    const column = row.column.trim();
    if (column === "" && row.type === "") return;
    if (column === "") {
      errors[`expectedTypes.${i}.column`] = { code: "column_needed" };
      return;
    }
    if (row.type === "") {
      errors[`expectedTypes.${i}.type`] = { code: "type_needed" };
      return;
    }
    if (seen.has(column)) {
      errors[`expectedTypes.${i}.column`] = { code: "duplicate_column" };
      return;
    }
    seen.add(column);
    expected.push({ column, type: row.type });
  });
  if (expected.length > 0) requirements.expectedTypes = expected;

  // Missing-value limits
  const overall = parsePercent(draft.maxMissingPctOverall);
  if (overall.error) errors.maxMissingPctOverall = overall.error;
  else if (overall.value !== undefined) requirements.maxMissingPctOverall = overall.value;

  const perColumn = parsePercent(draft.maxMissingPctPerColumn);
  if (perColumn.error) errors.maxMissingPctPerColumn = perColumn.error;
  else if (perColumn.value !== undefined) requirements.maxMissingPctPerColumn = perColumn.value;

  // Target
  const targetColumn = draft.targetColumn.trim();
  const ratioText = draft.maxImbalanceRatio.trim();
  if (targetColumn !== "" || ratioText !== "") {
    let ratio: number | undefined;
    if (ratioText === "") {
      errors.maxImbalanceRatio = { code: "ratio_needed" };
    } else if (!NUMBER_PATTERN.test(ratioText)) {
      errors.maxImbalanceRatio = { code: "not_a_number" };
    } else if (Number(ratioText) < 1) {
      errors.maxImbalanceRatio = { code: "below_min", min: 1 };
    } else {
      ratio = Number(ratioText);
    }
    if (targetColumn === "") errors.targetColumn = { code: "column_needed" };
    if (targetColumn !== "" && ratio !== undefined) {
      requirements.target = { column: targetColumn, maxImbalanceRatio: ratio };
    }
  }

  // Duplicates
  if (draft.duplicates === "none") requirements.allowDuplicates = false;

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, requirements };
}

function parsePercent(raw: string): { value?: number; error?: FieldError } {
  const trimmed = raw.trim();
  if (trimmed === "") return {};
  const text = trimmed.replace(/\s*%$/, "");
  if (!NUMBER_PATTERN.test(text)) return { error: { code: "not_a_number" } };
  const value = Number(text);
  if (value < 0) return { error: { code: "below_min", min: 0 } };
  if (value > 100) return { error: { code: "above_max", max: 100 } };
  return { value };
}

function uniqueNames(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    const name = line.trim();
    if (name !== "" && !out.includes(name)) out.push(name);
  }
  return out;
}
