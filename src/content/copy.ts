import type { AnalysisPhase } from "@/lib/analyze";
import { formatCount } from "@/lib/format";
import { MAX_FILE_BYTES } from "@/lib/limits";
import type { ColumnType, SourceFormat, ValueKind } from "@/lib/types";

/** UI strings. Keep user-facing text here, not in components. */

const maxMb = Math.round(MAX_FILE_BYTES / (1024 * 1024));

export const copy = {
  page: {
    title: "Datassentials",
    intro: "Load a dataset to get a profile and a fit report.",
    privacy: "Files are processed in your browser and never uploaded or stored.",
  },
  dropZone: {
    label: "Load a dataset",
    hint: `CSV, TSV, or JSON (an array of objects), up to ${maxMb} MB. Drop a file here or choose one.`,
    dragActive: "Drop the file to analyze it",
    button: "Choose file",
  },
  status: {
    phase: {
      reading: "Reading the file…",
      parsing: "Parsing rows…",
      profiling: "Profiling columns…",
      duplicates: "Checking for duplicate rows…",
    } satisfies Record<AnalysisPhase, string>,
    progressLabel: "Analysis progress",
    done: (fileName: string, rows: number, columns: number) =>
      `Analyzed ${fileName}: ${formatCount(rows)} ${rows === 1 ? "row" : "rows"}, ${formatCount(columns)} ${
        columns === 1 ? "column" : "columns"
      }.`,
    cleared: "Cleared. No dataset is loaded.",
  },
  errors: {
    unsupportedFormat: "This file type is not supported. Use a .csv, .tsv, or .json file.",
    tooLarge: (sizeBytes: number) =>
      `This file is ${(sizeBytes / (1024 * 1024)).toFixed(1)} MB. The limit is ${maxMb} MB.`,
    workerCrashed:
      "The analysis stopped unexpectedly. The file may be too large for this device's memory. Try a smaller file.",
    workerUnavailable: "This browser could not start the analysis. Try a recent version of Chrome, Firefox, Safari, or Edge.",
    multipleFiles: "Only one file can be analyzed at a time. The first file was used.",
  },
  profile: {
    summaryHeading: "Dataset summary",
    file: "File",
    format: "Format",
    size: "Size",
    delimiter: "Delimiter",
    rows: "Rows",
    columns: "Columns",
    duplicateRows: "Duplicate rows",
    missingCells: "Missing cells",
    issuesHeading: "File structure notes",
    issueRows: (rows: number[]) => `Rows: ${rows.join(", ")}`,
    columnsHeading: "Columns",
    tableCaption: "Profile of each column",
    tableScrollLabel: "Column profile table, scrolls horizontally",
    headers: {
      column: "Column",
      type: "Type",
      missing: "Missing",
      unique: "Unique",
      examples: "Examples",
      details: "Details",
      nonMatching: "Values not matching type",
    },
    originalHeader: (name: string) => `Header in file: "${name}"`,
    blankHeader: "Header in file is blank",
    stats: {
      min: "Min",
      max: "Max",
      mean: "Mean",
      median: "Median",
      std: "Std (n−1)",
      earliest: "Earliest",
      latest: "Latest",
      top: "Most common",
      kinds: "Value kinds",
    },
    notAvailable: "n/a",
    none: "None",
    typeLabels: {
      integer: "Integer",
      float: "Decimal",
      boolean: "Boolean",
      date: "Date",
      categorical: "Categorical",
      text: "Text",
      mixed: "Mixed",
      empty: "Empty (all missing)",
    } satisfies Record<ColumnType, string>,
    kindLabels: {
      boolean: "boolean",
      integer: "integer",
      float: "decimal",
      date: "date",
      string: "text",
    } satisfies Record<ValueKind, string>,
    delimiterLabels: { ",": "Comma", ";": "Semicolon", "\t": "Tab", "|": "Pipe" } as Record<string, string>,
    formatLabels: { csv: "CSV", tsv: "TSV", json: "JSON" } satisfies Record<SourceFormat, string>,
  },
  clear: "Clear",
};
