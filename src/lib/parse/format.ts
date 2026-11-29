import type { SourceFormat } from "../types";

/**
 * Supported formats are decided by file extension first, because browsers
 * report MIME types inconsistently (Windows often labels .csv files as
 * application/vnd.ms-excel). The MIME type is only used when the name has
 * no extension.
 */

const BY_EXTENSION: Record<string, SourceFormat> = {
  csv: "csv",
  tsv: "tsv",
  json: "json",
};

const BY_MIME: Record<string, SourceFormat> = {
  "text/csv": "csv",
  "text/tab-separated-values": "tsv",
  "application/json": "json",
};

/** Value for the file input's `accept` attribute. */
export const FILE_INPUT_ACCEPT = ".csv,.tsv,.json,text/csv,text/tab-separated-values,application/json";

/** The format of a file, or null if it is not supported. */
export function detectFormat(fileName: string, mimeType = ""): SourceFormat | null {
  const dot = fileName.lastIndexOf(".");
  if (dot > 0 && dot < fileName.length - 1) {
    return BY_EXTENSION[fileName.slice(dot + 1).toLowerCase()] ?? null;
  }
  const mime = mimeType.split(";")[0].trim().toLowerCase();
  return BY_MIME[mime] ?? null;
}
