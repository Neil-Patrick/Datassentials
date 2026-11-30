import type { AnalysisPhase } from "@/lib/analyze";
import { formatCount } from "@/lib/format";
import { MAX_FILE_BYTES } from "@/lib/limits";
import type { CheckStatus, ColumnType, SourceFormat, ValueKind, Verdict } from "@/lib/types";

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
  requirements: {
    heading: "What do you need from this dataset?",
    intro: "Every field is optional. Leave a field blank to skip that check.",
    optional: "(optional)",
    rows: {
      legend: "Size",
      minRows: "Minimum number of rows",
    },
    columns: {
      legend: "Columns",
      required: "Required columns",
      requiredHint: "One column name per line.",
      expectedTypes: "Expected column types",
      expectedTypesHint: "Choose a column and the type its values should have.",
      column: (n: number) => `Column for expected type ${n}`,
      type: (n: number) => `Expected type ${n}`,
      chooseType: "Choose a type",
      add: "Add expected type",
      remove: (n: number) => `Remove expected type ${n}`,
      removeVisible: "Remove",
    },
    missing: {
      legend: "Missing values",
      overall: "Maximum missing across all cells (%)",
      perColumn: "Maximum missing in any single column (%)",
    },
    target: {
      legend: "Class balance",
      column: "Target column",
      ratio: "Maximum class imbalance ratio",
      ratioHint: "Rows in the most common class divided by rows in the least common class. 1 means perfectly balanced.",
    },
    duplicates: {
      legend: "Duplicate rows",
      any: "Allowed (not checked)",
      none: "Not allowed",
    },
    submit: "Check fit",
    noRequirements: "Add at least one requirement to get a fit report.",
    errorPrefix: "Error:",
    errors: {
      not_a_number: "Enter a number, using a decimal point (for example 12.5).",
      not_whole_number: "Enter a whole number.",
      below_min: (min: number) => `Enter ${formatCount(min)} or more.`,
      above_max: (max: number) => `Enter ${formatCount(max)} or less.`,
      column_needed: "Enter a column name.",
      type_needed: "Choose a type.",
      ratio_needed: "Enter the maximum ratio.",
      duplicate_column: "This column already has an expected type.",
    },
  },
  report: {
    heading: "Fit report",
    verdicts: {
      fits: "Fits",
      fits_with_warnings: "Fits with warnings",
      does_not_fit: "Does not fit",
    } satisfies Record<Verdict, string>,
    statuses: { pass: "Pass", warn: "Warn", fail: "Fail" } satisfies Record<CheckStatus, string>,
    summary: (counts: Record<CheckStatus, number>) =>
      [
        `${formatCount(counts.pass)} passed`,
        `${formatCount(counts.warn)} ${counts.warn === 1 ? "warning" : "warnings"}`,
        `${formatCount(counts.fail)} failed`,
      ].join(", "),
    announcement: (verdict: string, summary: string) => `Fit report: ${verdict}. ${summary}.`,
    checksHeading: "Checks",
    notCheckedHeading: "Not checked (left blank)",
    columns: { check: "Check", need: "You need", found: "Found", result: "Result" },
    stale:
      "You've changed the requirements since this report. Press Check fit to update it; until then, the report and downloads show the earlier result.",
    /** "You need" cell for checks the user did not ask for (file structure). */
    alwaysChecked: "Always checked",
    /** Decorative stamp beside the verdict; the verdict text carries the meaning. */
    stamps: {
      fits: "Accepted",
      fits_with_warnings: "Accepted with notes",
      does_not_fit: "Rejected",
    } satisfies Record<Verdict, string>,
    legend: { need: "Blue ink: what you asked for", found: "Graphite: what the file contains" },
  },
  export: {
    heading: "Export",
    withReport: "Downloads include the dataset profile and the fit report.",
    withoutReport: "Downloads include the dataset profile. Press Check fit first to include a fit report.",
    markdown: "Download Markdown",
    json: "Download JSON",
  },
  clear: "Clear",
};
