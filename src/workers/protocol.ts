import type { AnalysisEvent } from "@/lib/analyze";
import type { SourceFormat } from "@/lib/types";

/**
 * Messages between the page and the analysis worker.
 *
 * - The page creates one worker per file and terminates it on result,
 *   error, a new file, or Clear. terminate() is the cancel mechanism and
 *   frees the worker's copy of the data.
 * - `jobId` lets the page ignore late messages from a job it no longer
 *   cares about.
 * - The File is structured-cloned (a handle, not a copy of its bytes); the
 *   worker reads it.
 */

/** Page -> worker. */
export interface AnalyzeRequest {
  type: "analyze";
  jobId: string;
  file: File;
  format: SourceFormat;
}

/** Worker -> page: progress events, then one result or error. */
export type WorkerMessage = AnalysisEvent & { jobId: string };
