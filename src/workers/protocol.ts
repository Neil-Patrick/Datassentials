import type { AnalysisEvent } from "@/lib/analyze";
import type { ChartQuery, ChartResult } from "@/lib/charts";
import type { SourceFormat } from "@/lib/types";

/**
 * Messages between the page and the analysis worker.
 *
 * - The page creates one worker per file. After the result, the worker
 *   stays alive holding the parsed table, so it can answer chart queries.
 *   The page terminates it on a new file, Clear, or leaving the page;
 *   terminate() frees the worker's copy of the data.
 * - `jobId` lets the page ignore late messages from a job it no longer
 *   cares about.
 * - The File is structured-cloned (a handle, not a copy of its bytes); the
 *   worker reads it.
 * - Chart answers are small aggregates (see src/lib/charts.ts), never rows.
 */

/** Page -> worker: analyze a file. */
export interface AnalyzeRequest {
  type: "analyze";
  jobId: string;
  file: File;
  format: SourceFormat;
}

/** Page -> worker: one chart, from the table the worker holds. */
export interface ChartRequest {
  type: "chart";
  requestId: number;
  query: ChartQuery;
}

export type WorkerRequest = AnalyzeRequest | ChartRequest;

/** Worker -> page: the answer to one ChartRequest. */
export type ChartResponse =
  | { type: "chart-result"; requestId: number; result: ChartResult }
  | { type: "chart-error"; requestId: number; message: string };

/** Worker -> page: progress events, then one result or error; later, chart answers. */
export type WorkerMessage = (AnalysisEvent & { jobId: string }) | ChartResponse;
