import Papa from "papaparse";
import { AnalysisError } from "../errors";
import { ISSUE_SAMPLE_ROWS_LIMIT } from "../limits";
import type { ParseIssue, Table } from "../types";
import { normalizeDelimitedRows } from "./normalize";

/**
 * CSV/TSV parsing with Papa Parse.
 *
 * - Input is already-decoded text (the worker reads files with File.text(),
 *   which decodes UTF-8). Other encodings are not supported.
 * - The first row is the header.
 * - TSV always splits on tabs. CSV auto-detects among , ; tab | so
 *   semicolon-separated exports work; a single-column file falls back to
 *   comma. The delimiter used is returned.
 * - Values stay strings (no dynamic typing): inference happens in infer.ts,
 *   and Papa's typing would turn "007" into 7.
 * - Completely empty lines are skipped.
 * - Parsing runs in chunks so progress can be reported.
 */

export interface DelimitedOptions {
  format: "csv" | "tsv";
  /** Called with 0..1 as parsing advances. Ends with 1. */
  onProgress?: (fraction: number) => void;
  /** Characters per chunk. Exposed for tests. */
  chunkSize?: number;
}

export interface DelimitedResult {
  table: Table;
  issues: ParseIssue[];
  delimiter: string;
}

const DEFAULT_CHUNK_SIZE = 1024 * 1024;
const CSV_DELIMITERS = [",", ";", "\t", "|"];

export function parseDelimited(text: string, options: DelimitedOptions): DelimitedResult {
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  if (input.trim() === "") {
    throw new AnalysisError("empty_file", "The file is empty.");
  }

  const rawRows: string[][] = [];
  const quoteProblemRows: number[] = [];
  let quoteProblemCount = 0;
  let delimiter = options.format === "tsv" ? "\t" : ",";

  Papa.parse<string[]>(input, {
    header: false,
    dynamicTyping: false,
    skipEmptyLines: true,
    delimiter: options.format === "tsv" ? "\t" : "",
    delimitersToGuess: CSV_DELIMITERS,
    chunkSize: options.chunkSize ?? DEFAULT_CHUNK_SIZE,
    chunk: (results: Papa.ParseResult<string[]>) => {
      const rowsBefore = rawRows.length;
      for (const row of results.data) rawRows.push(row);
      delimiter = results.meta.delimiter;
      for (const error of results.errors) {
        // A single-column file has nothing to detect; comma is correct.
        if (error.code === "UndetectableDelimiter") continue;
        quoteProblemCount++;
        if (quoteProblemRows.length < ISSUE_SAMPLE_ROWS_LIMIT && error.row !== undefined) {
          // Index across all raw rows; the header is index 0, so this is
          // also the 1-based data row number.
          quoteProblemRows.push(rowsBefore + error.row);
        }
      }
      options.onProgress?.(Math.min(results.meta.cursor / input.length, 1));
    },
    // For string input Papa runs `chunk` synchronously, so all rows are in
    // place when parse() returns (covered by tests). The type definitions
    // only allow `chunk` alongside `complete`, hence this no-op.
    complete: () => {},
  });
  options.onProgress?.(1);

  if (rawRows.length === 0) {
    throw new AnalysisError("empty_file", "The file is empty.");
  }

  const { table, issues } = normalizeDelimitedRows(rawRows);
  if (quoteProblemCount > 0) {
    issues.push({
      code: "delimited_parse_warning",
      count: quoteProblemCount,
      sampleRows: quoteProblemRows,
      message: `${quoteProblemCount} quoting ${
        quoteProblemCount === 1 ? "problem was" : "problems were"
      } found, such as an unclosed quote. Affected rows may have merged or split values.`,
    });
  }
  return { table, issues, delimiter };
}
