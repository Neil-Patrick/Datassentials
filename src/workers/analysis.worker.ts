import { runAnalysis } from "@/lib/analyze";
import type { AnalyzeRequest, WorkerMessage } from "./protocol";

/**
 * Analysis Web Worker. A thin shell around runAnalysis: all logic lives in
 * src/lib so it can be unit tested. Nothing here logs or sends data
 * anywhere except back to the page.
 */

// Typed locally instead of pulling in the "webworker" lib, whose global
// declarations conflict with the "dom" lib used by the rest of the app.
const ctx = self as unknown as {
  onmessage: ((event: MessageEvent<AnalyzeRequest>) => void) | null;
  postMessage: (message: WorkerMessage) => void;
};

ctx.onmessage = (event) => {
  const request = event.data;
  if (request?.type !== "analyze") return;

  const { jobId, file, format } = request;
  void runAnalysis(
    {
      fileName: file.name,
      sizeBytes: file.size,
      format,
      // Blob.text() decodes UTF-8 and drops a leading BOM.
      readText: () => file.text(),
    },
    (analysisEvent) => ctx.postMessage({ ...analysisEvent, jobId }),
  );
};
