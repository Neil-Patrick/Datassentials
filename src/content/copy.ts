import { MAX_FILE_BYTES } from "@/lib/limits";
import type { AnalysisPhase } from "@/lib/analyze";

/** UI strings. Keep user-facing text here, not in components. */

const maxMb = Math.round(MAX_FILE_BYTES / (1024 * 1024));
const count = new Intl.NumberFormat("en");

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
    } satisfies Record<AnalysisPhase, string>,
    progressLabel: "Analysis progress",
    done: (fileName: string, rows: number, columns: number) =>
      `Analyzed ${fileName}: ${count.format(rows)} ${rows === 1 ? "row" : "rows"}, ${count.format(columns)} ${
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
  summary: {
    heading: "Summary",
    rows: "Rows",
    columns: "Columns",
    duplicateRows: "Duplicate rows",
    missingCells: "Missing cells",
  },
  clear: "Clear",
  formatCount: (n: number) => count.format(n),
};
