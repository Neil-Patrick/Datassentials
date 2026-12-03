import { runAnalysis } from "@/lib/analyze";
import { ChartError, runChartQuery } from "@/lib/charts";
import type { Table } from "@/lib/types";
import type { WorkerMessage, WorkerRequest } from "./protocol";

/**
 * Analysis Web Worker. A thin shell around runAnalysis and runChartQuery:
 * all logic lives in src/lib so it can be unit tested. Nothing here logs or
 * sends data anywhere except back to the page.
 *
 * After a successful analysis it keeps the parsed table in memory to answer
 * chart queries. The page terminates the worker to release it.
 */

// Typed locally instead of pulling in the "webworker" lib, whose global
// declarations conflict with the "dom" lib used by the rest of the app.
const ctx = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerMessage) => void;
};

let table: Table | null = null;

ctx.onmessage = (event) => {
  const request = event.data;

  if (request?.type === "chart") {
    const { requestId, query } = request;
    if (!table) {
      ctx.postMessage({ type: "chart-error", requestId, message: "The dataset is no longer loaded." });
      return;
    }
    try {
      ctx.postMessage({ type: "chart-result", requestId, result: runChartQuery(table, query) });
    } catch (error) {
      // ChartError messages name columns only; anything else could carry
      // file content, so it gets a generic message.
      const message = error instanceof ChartError ? error.message : "This chart could not be made from the file.";
      ctx.postMessage({ type: "chart-error", requestId, message });
    }
    return;
  }

  if (request?.type !== "analyze") return;
  const { jobId, file, format } = request;
  table = null;
  void runAnalysis(
    {
      fileName: file.name,
      sizeBytes: file.size,
      format,
      // Blob.text() decodes UTF-8 and drops a leading BOM.
      readText: () => file.text(),
    },
    (analysisEvent) => ctx.postMessage({ ...analysisEvent, jobId }),
    { onTable: (parsed) => (table = parsed) },
  );
};
