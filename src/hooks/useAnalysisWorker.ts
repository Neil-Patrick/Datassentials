"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { copy } from "@/content/copy";
import type { AnalysisPhase } from "@/lib/analyze";
import type { AnalysisErrorCode } from "@/lib/errors";
import { MAX_FILE_BYTES } from "@/lib/limits";
import { detectFormat } from "@/lib/parse/format";
import type { DatasetProfile } from "@/lib/types";
import type { AnalyzeRequest, WorkerMessage } from "@/workers/protocol";

export type AnalysisState =
  | { status: "idle"; cleared: boolean }
  | { status: "processing"; fileName: string; phase: AnalysisPhase; fraction: number | null }
  | { status: "done"; profile: DatasetProfile }
  | { status: "error"; code: AnalysisErrorCode | "worker_crashed"; message: string };

/**
 * Runs dataset analysis in a Web Worker.
 *
 * - One worker per file: a new file or clear() terminates the previous
 *   worker, which also frees its copy of the data.
 * - Format and size are checked here first, so unsupported or oversized
 *   files never reach the worker.
 * - clear() drops the profile from state; nothing else holds the data.
 */
export function useAnalysisWorker() {
  const [state, setState] = useState<AnalysisState>({ status: "idle", cleared: false });
  const workerRef = useRef<Worker | null>(null);
  const jobRef = useRef(0);

  const stopWorker = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
  }, []);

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
        if (message.jobId !== jobId || jobRef.current !== Number(jobId)) return;
        if (message.type === "progress") {
          setState({ status: "processing", fileName: file.name, phase: message.phase, fraction: message.fraction });
        } else if (message.type === "result") {
          stopWorker();
          setState({ status: "done", profile: message.profile });
        } else {
          stopWorker();
          setState({ status: "error", code: message.code, message: message.message });
        }
      };
      // Uncaught failure inside the worker, typically running out of memory.
      worker.onerror = (event) => {
        event.preventDefault();
        if (jobRef.current !== Number(jobId)) return;
        stopWorker();
        setState({ status: "error", code: "worker_crashed", message: copy.errors.workerCrashed });
      };

      setState({ status: "processing", fileName: file.name, phase: "reading", fraction: null });
      const request: AnalyzeRequest = { type: "analyze", jobId, file, format };
      worker.postMessage(request);
    },
    [stopWorker],
  );

  const clear = useCallback(() => {
    stopWorker();
    jobRef.current++;
    setState({ status: "idle", cleared: true });
  }, [stopWorker]);

  useEffect(() => stopWorker, [stopWorker]);

  return { state, analyze, clear };
}
