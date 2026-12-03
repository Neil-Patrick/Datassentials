import { AnalysisError, type AnalysisErrorCode } from "./errors";
import { MAX_FILE_BYTES } from "./limits";
import { parseDelimited } from "./parse/delimited";
import { parseJsonRecords } from "./parse/json";
import { profileTable } from "./profile";
import type { DatasetProfile, DatasetSource, ParseIssue, SourceFormat, Table } from "./types";

/**
 * The full analysis pipeline the Web Worker runs: size check, read, parse,
 * profile. Kept free of worker APIs so it can be tested in Node.
 *
 * Emits progress events, then exactly one result or error event.
 * Error messages are always safe to show: AnalysisError messages never
 * contain cell values, and any other failure gets a generic message.
 */

export type AnalysisPhase = "reading" | "parsing" | "profiling" | "duplicates";

export type AnalysisEvent =
  | { type: "progress"; phase: AnalysisPhase; /** 0..1, or null when unknown */ fraction: number | null }
  | { type: "result"; profile: DatasetProfile }
  | { type: "error"; code: AnalysisErrorCode; message: string };

export interface AnalysisInput {
  fileName: string;
  sizeBytes: number;
  format: SourceFormat;
  /** Reads the file as UTF-8 text. Only called after the size check. */
  readText: () => Promise<string>;
}

export interface AnalysisOptions {
  /** Minimum time between progress events within a phase. */
  progressIntervalMs?: number;
  /** Clock, injectable for tests. */
  now?: () => number;
  /**
   * Receives the parsed table just before the result is emitted, so the
   * worker can keep it for chart queries. Not called on error.
   */
  onTable?: (table: Table) => void;
}

const DEFAULT_PROGRESS_INTERVAL_MS = 100;

export async function runAnalysis(
  input: AnalysisInput,
  emit: (event: AnalysisEvent) => void,
  options: AnalysisOptions = {},
): Promise<void> {
  const progress = createProgressThrottle(
    emit,
    options.progressIntervalMs ?? DEFAULT_PROGRESS_INTERVAL_MS,
    options.now ?? Date.now,
  );

  try {
    if (input.sizeBytes > MAX_FILE_BYTES) {
      throw new AnalysisError(
        "too_large",
        `The file is larger than the ${Math.round(MAX_FILE_BYTES / (1024 * 1024))} MB limit.`,
      );
    }

    progress("reading", null);
    const text = await input.readText();

    progress("parsing", 0);
    let parsed: { table: Table; issues: ParseIssue[]; delimiter: string | null };
    if (input.format === "json") {
      parsed = { ...parseJsonRecords(text), delimiter: null };
    } else {
      parsed = parseDelimited(text, {
        format: input.format,
        onProgress: (fraction) => progress("parsing", fraction),
      });
    }
    progress("parsing", 1);

    const source: DatasetSource = {
      fileName: input.fileName,
      format: input.format,
      sizeBytes: input.sizeBytes,
      delimiter: parsed.delimiter,
    };
    progress("profiling", 0);
    const profile = profileTable(parsed.table, source, parsed.issues, (step, fraction) =>
      progress(step === "columns" ? "profiling" : "duplicates", fraction),
    );

    options.onTable?.(parsed.table);
    emit({ type: "result", profile });
  } catch (error) {
    if (error instanceof AnalysisError) {
      emit({ type: "error", code: error.code, message: error.message });
    } else {
      // Unknown errors could carry file content in their message, so it is
      // never forwarded.
      emit({
        type: "error",
        code: "internal",
        message: "Something went wrong while analyzing the file. Try again, or try a smaller file.",
      });
    }
  }
}

/**
 * Wraps `emit` so progress events go out at most every `intervalMs` within
 * a phase. The first event of a phase and a fraction of 1 are always sent,
 * and a repeat of the last value sent is never sent.
 */
export function createProgressThrottle(
  emit: (event: AnalysisEvent) => void,
  intervalMs: number,
  now: () => number,
): (phase: AnalysisPhase, fraction: number | null) => void {
  let lastPhase: AnalysisPhase | null = null;
  let lastFraction: number | null = null;
  let lastTime = -Infinity;

  return (phase, fraction) => {
    const time = now();
    const phaseChanged = phase !== lastPhase;
    if (!phaseChanged && fraction === lastFraction) return;
    if (!phaseChanged && fraction !== 1 && time - lastTime < intervalMs) return;
    lastPhase = phase;
    lastFraction = fraction;
    lastTime = time;
    emit({ type: "progress", phase, fraction });
  };
}
