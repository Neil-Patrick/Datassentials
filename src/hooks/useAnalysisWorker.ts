"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { copy } from "@/content/copy";
import type { AnalysisPhase } from "@/lib/analyze";
import type { ChartQuery, ChartResult } from "@/lib/charts";
import type { AnalysisErrorCode } from "@/lib/errors";
import { MAX_FILE_BYTES } from "@/lib/limits";
import { detectFormat } from "@/lib/parse/format";
import type { DatasetProfile } from "@/lib/types";
import type { AnalyzeRequest, ChartRequest, WorkerMessage } from "@/workers/protocol";

export type AnalysisState =
  | { status: "idle"; cleared: boolean }
  | { status: "processing"; fileName: string; phase: AnalysisPhase; fraction: number | null }
  | { status: "done"; profile: DatasetProfile }
  | { status: "error"; code: AnalysisErrorCode | "worker_crashed"; message: string };

/**
 * Why a chart query failed. `failed` carries the worker's message, which
 * names columns only; the other codes get their wording in the UI.
 * - unavailable: no dataset is loaded (cleared, replaced, or still loading)
 * - crashed: the worker stopped, typically out of memory
 */
export class ChartQueryError extends Error {
  constructor(
    readonly code: "unavailable" | "crashed" | "failed",
    message: string = code,
  ) {
    super(message);
  }
}

interface Pending {
  resolve: (result: ChartResult) => void;
  reject: (error: ChartQueryError) => void;
}

/**
 * Runs dataset analysis in a Web Worker, then answers chart queries from it.
 *
 * - One worker per file. After the result it stays alive holding the
 *   parsed table, so query() can ask it for chart data.
 * - A new file or clear() terminates the worker, which frees its copy of
 *   the data, and rejects any queries still waiting.
 * - Format and size are checked here first, so unsupported or oversized
 *   files never reach the worker.
 * - clear() drops the profile from state; nothing else holds the data.
 */
export function useAnalysisWorker() {
  const [state, setState] = useState<AnalysisState>({ status: "idle", cleared: false });
  const workerRef = useRef<Worker | null>(null);
  const jobRef = useRef(0);
  // True once the current worker has delivered its profile and holds the table.
  const readyRef = useRef(false);
  const pendingRef = useRef(new Map<number, Pending>());
  const nextRequestRef = useRef(0);

  const rejectPending = useCallback((code: "unavailable" | "crashed") => {
    for (const { reject } of pendingRef.current.values()) reject(new ChartQueryError(code));
    pendingRef.current.clear();
  }, []);

  const stopWorker = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    readyRef.current = false;
    rejectPending("unavailable");
  }, [rejectPending]);

  const analyze = useCallback(
    (file: File) => {
      stopWorker();
      const jobId = String(++jobRef.current);

      const format = detectFormat(file.name, file.type);
      if (format === null) {
        setState({ status: "error", code: "unsupported_format", message: copy.errors.unsupportedFormat });
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setState({ status: "error", code: "too_large", message: copy.errors.tooLarge(file.size) });
        return;
      }

      let worker: Worker;
      try {
        worker = new Worker(new URL("../workers/analysis.worker.ts", import.meta.url), { type: "module" });
      } catch {
        setState({ status: "error", code: "internal", message: copy.errors.workerUnavailable });
        return;
      }
      workerRef.current = worker;

      worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        const message = event.data;
        if (workerRef.current !== worker) return;

        if (message.type === "chart-result" || message.type === "chart-error") {
          const pending = pendingRef.current.get(message.requestId);
          if (!pending) return;
          pendingRef.current.delete(message.requestId);
          if (message.type === "chart-result") pending.resolve(message.result);
          else pending.reject(new ChartQueryError("failed", message.message));
          return;
        }

        if (message.jobId !== jobId || jobRef.current !== Number(jobId)) return;
        if (message.type === "progress") {
          setState({ status: "processing", fileName: file.name, phase: message.phase, fraction: message.fraction });
        } else if (message.type === "result") {
          // Keep the worker: it holds the table for chart queries.
          readyRef.current = true;
          setState({ status: "done", profile: message.profile });
        } else {
          stopWorker();
          setState({ status: "error", code: message.code, message: message.message });
        }
      };
      // Uncaught failure inside the worker, typically running out of memory.
      worker.onerror = (event) => {
        event.preventDefault();
        if (workerRef.current !== worker) return;
        if (readyRef.current) {
          // The profile is already shown and stays; only charts stop working.
          workerRef.current = null;
          readyRef.current = false;
          worker.terminate();
          rejectPending("crashed");
          return;
        }
        stopWorker();
        setState({ status: "error", code: "worker_crashed", message: copy.errors.workerCrashed });
      };

      setState({ status: "processing", fileName: file.name, phase: "reading", fraction: null });
      const request: AnalyzeRequest = { type: "analyze", jobId, file, format };
      worker.postMessage(request);
    },
    [stopWorker, rejectPending],
  );

  /** Chart data for the loaded dataset, computed in the worker. */
  const query = useCallback((chart: ChartQuery): Promise<ChartResult> => {
    const worker = workerRef.current;
    if (!worker || !readyRef.current) return Promise.reject(new ChartQueryError("unavailable"));
    const requestId = ++nextRequestRef.current;
    return new Promise<ChartResult>((resolve, reject) => {
      pendingRef.current.set(requestId, { resolve, reject });
      const request: ChartRequest = { type: "chart", requestId, query: chart };
      worker.postMessage(request);
    });
  }, []);

  const clear = useCallback(() => {
    stopWorker();
    jobRef.current++;
    setState({ status: "idle", cleared: true });
  }, [stopWorker]);

  useEffect(() => stopWorker, [stopWorker]);

  return { state, analyze, query, clear };
}
