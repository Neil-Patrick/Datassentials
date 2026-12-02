import { copy } from "@/content/copy";
import type { AnalysisState } from "@/hooks/useAnalysisWorker";

interface StatusRegionProps {
  state: AnalysisState;
  /** Extra note shown with the status, e.g. that extra files were ignored. */
  note?: string | null;
}

/**
 * Announces analysis status to screen readers. The live region only changes
 * on phase changes and outcomes, so it is not chatty; the progress bar
 * carries the percentage and is not live.
 */
export function StatusRegion({ state, note }: StatusRegionProps) {
  let message = "";
  if (state.status === "processing") message = copy.status.phase[state.phase];
  else if (state.status === "done")
    message = copy.status.done(state.profile.source.fileName, state.profile.rowCount, state.profile.columnCount);
  else if (state.status === "idle" && state.cleared) message = copy.status.cleared;

  return (
    <div className="flex flex-col gap-2">
      <p role="status" aria-live="polite" className="min-h-6">
        {message}
        {note ? ` ${note}` : ""}
      </p>
      {state.status === "processing" && (
        <progress
          aria-label={copy.status.progressLabel}
          max={1}
          // Omitting value makes the bar indeterminate while reading.
          value={state.fraction ?? undefined}
          className="h-2 w-full accent-accent"
        />
      )}
      <div role="alert">
        {state.status === "error" && <p className="font-semibold text-fail">{state.message}</p>}
      </div>
    </div>
  );
}
