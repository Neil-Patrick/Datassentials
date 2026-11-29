"use client";

import { useState } from "react";
import { copy } from "@/content/copy";
import { useAnalysisWorker } from "@/hooks/useAnalysisWorker";
import { FileDropZone } from "./FileDropZone";
import { StatusRegion } from "./StatusRegion";

/** The tool: file input, analysis status, results, and Clear. */
export function DatasetChecker() {
  const { state, analyze, clear } = useAnalysisWorker();
  const [note, setNote] = useState<string | null>(null);

  return (
    <div className="mt-6 flex flex-col gap-4">
      <FileDropZone
        onFile={(file, extraFilesIgnored) => {
          setNote(extraFilesIgnored ? copy.errors.multipleFiles : null);
          analyze(file);
        }}
      />

      <StatusRegion state={state} note={note} />

      {state.status !== "idle" && (
        <button
          type="button"
          onClick={() => {
            setNote(null);
            clear();
          }}
          className="min-h-11 self-start rounded-md border border-foreground px-4 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          {copy.clear}
        </button>
      )}

      {state.status === "done" && (
        // Temporary summary; the full profile view comes next.
        <section aria-labelledby="summary-heading">
          <h2 id="summary-heading" className="text-lg font-semibold">
            {copy.summary.heading}
          </h2>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt>{copy.summary.rows}</dt>
            <dd>{copy.formatCount(state.profile.rowCount)}</dd>
            <dt>{copy.summary.columns}</dt>
            <dd>{copy.formatCount(state.profile.columnCount)}</dd>
            <dt>{copy.summary.duplicateRows}</dt>
            <dd>{copy.formatCount(state.profile.duplicateRowCount)}</dd>
            <dt>{copy.summary.missingCells}</dt>
            <dd>{copy.formatCount(state.profile.missingCellCount)}</dd>
          </dl>
        </section>
      )}
    </div>
  );
}
