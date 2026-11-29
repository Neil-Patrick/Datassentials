import { ISSUE_SAMPLE_ROWS_LIMIT } from "../limits";
import type { Cell, ColumnHeader, ParseIssue, Table } from "../types";

/**
 * Header and row normalization shared by all formats.
 *
 * Headers:
 * - Names are trimmed. `originalName` keeps the raw header.
 * - A blank header becomes `column_N` (N = 1-based position).
 * - A repeated header keeps its first occurrence; later ones become
 *   `name_2`, `name_3`, ... Generated names never collide with a header that
 *   is really in the file (["a", "a", "a_2"] gives a, a_3, a_2).
 *
 * Rows (delimited files):
 * - Rows shorter than the header are padded with null (missing).
 * - Rows longer than the header add columns named `column_N`, so no value
 *   is silently dropped.
 * Each case is reported as a ParseIssue.
 */

export function buildHeaders(originalNames: readonly string[]): {
  columns: ColumnHeader[];
  issues: ParseIssue[];
} {
  const trimmed = originalNames.map((name) => name.trim());
  const reserved = new Set(trimmed.filter((name) => name !== ""));
  const used = new Set<string>();
  const blankPositions: number[] = [];
  const duplicatePositions: number[] = [];

  const columns = originalNames.map((originalName, index) => {
    const name = trimmed[index];
    let finalName: string;
    if (name !== "" && !used.has(name)) {
      finalName = name;
    } else if (name === "") {
      blankPositions.push(index + 1);
      finalName = uniqueName(`column_${index + 1}`, reserved, used, true);
    } else {
      duplicatePositions.push(index + 1);
      finalName = uniqueName(name, reserved, used, false);
    }
    used.add(finalName);
    return { name: finalName, originalName, index };
  });

  const issues: ParseIssue[] = [];
  if (blankPositions.length > 0) {
    issues.push({
      code: "blank_header",
      count: blankPositions.length,
      message: `${plural(blankPositions.length, "column has", "columns have")} no header and ${
        blankPositions.length === 1 ? "was" : "were"
      } named column_N (position ${listPositions(blankPositions)}).`,
    });
  }
  if (duplicatePositions.length > 0) {
    issues.push({
      code: "duplicate_header",
      count: duplicatePositions.length,
      message: `${plural(duplicatePositions.length, "column repeats", "columns repeat")} an earlier header and ${
        duplicatePositions.length === 1 ? "was" : "were"
      } renamed with a numeric suffix (position ${listPositions(duplicatePositions)}).`,
    });
  }
  return { columns, issues };
}

/**
 * Turn raw delimited rows (first row = header) into a Table.
 * `rawRows` must contain at least the header row.
 */
export function normalizeDelimitedRows(rawRows: readonly string[][]): {
  table: Table;
  issues: ParseIssue[];
} {
  const [headerRow, ...dataRows] = rawRows;
  const headerWidth = headerRow.length;

  let width = headerWidth;
  const shortRows: number[] = [];
  const longRows: number[] = [];
  dataRows.forEach((row, i) => {
    if (row.length < headerWidth) shortRows.push(i + 1);
    else if (row.length > headerWidth) longRows.push(i + 1);
    if (row.length > width) width = row.length;
  });

  // Header issues come from the real header only. Extra columns from long
  // rows get blank original names, so they are named column_N like any
  // other blank header, and are reported as long_rows instead.
  const { columns: headerColumns, issues } = buildHeaders(headerRow);
  const columns =
    width > headerWidth
      ? buildHeaders([...headerRow, ...Array<string>(width - headerWidth).fill("")]).columns
      : headerColumns;

  const rows: Cell[][] = dataRows.map((row) => {
    if (row.length === width) return row;
    const padded: Cell[] = row.slice();
    while (padded.length < width) padded.push(null);
    return padded;
  });

  if (shortRows.length > 0) {
    issues.push({
      code: "short_rows",
      count: shortRows.length,
      sampleRows: shortRows.slice(0, ISSUE_SAMPLE_ROWS_LIMIT),
      message: `${plural(shortRows.length, "row has", "rows have")} fewer values than the header; the missing values are treated as empty.`,
    });
  }
  if (longRows.length > 0) {
    issues.push({
      code: "long_rows",
      count: longRows.length,
      sampleRows: longRows.slice(0, ISSUE_SAMPLE_ROWS_LIMIT),
      message: `${plural(longRows.length, "row has", "rows have")} more values than the header; ${plural(
        width - headerWidth,
        "unnamed column was",
        "unnamed columns were",
      )} added.`,
    });
  }

  return { table: { columns, rows }, issues };
}

function uniqueName(
  base: string,
  reserved: ReadonlySet<string>,
  used: ReadonlySet<string>,
  tryBaseFirst: boolean,
): string {
  if (tryBaseFirst && !reserved.has(base) && !used.has(base)) return base;
  for (let k = 2; ; k++) {
    const candidate = `${base}_${k}`;
    if (!reserved.has(candidate) && !used.has(candidate)) return candidate;
  }
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function listPositions(positions: number[]): string {
  const shown = positions.slice(0, ISSUE_SAMPLE_ROWS_LIMIT).join(", ");
  return positions.length > ISSUE_SAMPLE_ROWS_LIMIT ? `${shown}, ...` : shown;
}
