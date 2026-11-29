import { AnalysisError } from "../errors";
import type { Cell, ParseIssue, Table } from "../types";
import { buildHeaders } from "./normalize";

/**
 * JSON parsing: the file must be an array of objects, one object per row.
 *
 * - Columns are the union of all keys, in the order they are first seen
 *   (within one object, JavaScript lists integer-like keys such as "1"
 *   before other keys).
 * - A key absent from an object is a missing value.
 * - Strings, numbers, booleans, and null keep their JSON types.
 * - Nested objects and arrays are kept as their JSON text and reported.
 * - Headers go through the same normalization as CSV (blank key "" becomes
 *   column_N, keys equal after trimming get a suffix).
 * - Numbers beyond 2^53 lose precision in JSON.parse; this is not detected.
 *
 * Error messages never include file content: V8's SyntaxError message
 * quotes part of the input, so it is replaced with a generic message.
 */
export function parseJsonRecords(text: string): { table: Table; issues: ParseIssue[] } {
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  if (input.trim() === "") {
    throw new AnalysisError("empty_file", "The file is empty.");
  }

  let data: unknown;
  try {
    data = JSON.parse(input);
  } catch {
    throw new AnalysisError(
      "invalid_json",
      "The file is not valid JSON. Check for missing commas, brackets, or quotes.",
    );
  }

  if (!Array.isArray(data)) {
    throw new AnalysisError(
      "not_array_of_objects",
      "The JSON must be an array of objects, like [{ \"a\": 1 }, { \"a\": 2 }].",
    );
  }
  if (data.length === 0) {
    throw new AnalysisError("empty_file", "The JSON array is empty.");
  }

  const keyOrder = new Map<string, number>();
  data.forEach((record, i) => {
    if (!isPlainObject(record)) {
      throw new AnalysisError(
        "not_array_of_objects",
        `Item ${i + 1} in the JSON array is not an object. Every item must be an object with named fields.`,
      );
    }
    for (const key of Object.keys(record)) {
      if (!keyOrder.has(key)) keyOrder.set(key, keyOrder.size);
    }
  });

  const keys = Array.from(keyOrder.keys());
  const { columns, issues } = buildHeaders(keys);

  let nestedCount = 0;
  const nestedColumns = new Set<number>();
  const rows: Cell[][] = (data as Record<string, unknown>[]).map((record) =>
    keys.map((key, col) => {
      if (!Object.hasOwn(record, key)) return null;
      const value = record[key];
      if (value === null || typeof value !== "object") return value as Cell;
      nestedCount++;
      nestedColumns.add(col);
      return JSON.stringify(value);
    }),
  );

  if (nestedCount > 0) {
    issues.push({
      code: "nested_values",
      count: nestedCount,
      message: `${nestedCount} ${nestedCount === 1 ? "value is" : "values are"} a nested object or list (in ${
        nestedColumns.size
      } ${nestedColumns.size === 1 ? "column" : "columns"}) and ${
        nestedCount === 1 ? "is" : "are"
      } treated as text.`,
    });
  }

  return { table: { columns, rows }, issues };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
