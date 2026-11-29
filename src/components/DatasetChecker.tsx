"use client";

import { useState } from "react";
import { copy } from "@/content/copy";
import { useAnalysisWorker } from "@/hooks/useAnalysisWorker";
import { FileDropZone } from "./FileDropZone";
import { ProfileView } from "./ProfileView";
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

      {state.status === "done" && <ProfileView profile={state.profile} />}
    </div>
  );
}
