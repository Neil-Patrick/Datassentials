"use client";

import { useEffect, useRef, useState } from "react";
import { overallFraction, phaseAt, releaseAt, shownFill } from "@/lib/loadingBar";
import type { AnalysisState } from "./useAnalysisWorker";

interface Run {
  fileName: string;
  start: number;
  /** Elapsed ms when the analysis finished, or null while it runs. */
  doneAt: number | null;
  /** True once the worker reported a phase after reading. */
  pastReading: boolean;
}

/**
 * Wraps the analysis state so every load shows the loading bar filling to
 * 100% before the results appear (src/lib/loadingBar.ts): about a second for
 * an instant file, and the real progress for a slow one. While it fills, the
 * state stays "processing" with the bar's own fill and phase.
 *
 * Errors, Clear and a new file pass through at once. With reduced motion the
 * bar isn't animated: the real state passes straight through, as before.
 */
export function useLoadingBar(state: AnalysisState): AnalysisState {
  const runRef = useRef<Run | null>(null);
  const [shown, setShown] = useState<AnalysisState>(state);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now = performance.now();

    if (state.status === "processing") {
      const run = runRef.current;
      // A new load: no run yet, the last one finished, another file, or the
      // same file starting over (back to reading after a later phase).
      const restarted = run !== null && state.phase === "reading" && run.pastReading;
      if (!run || run.doneAt !== null || run.fileName !== state.fileName || restarted) {
        runRef.current = { fileName: state.fileName, start: now, doneAt: null, pastReading: false };
      }
      if (state.phase !== "reading") runRef.current!.pastReading = true;
    } else if (state.status === "done" && runRef.current && runRef.current.doneAt === null) {
      runRef.current.doneAt = now - runRef.current.start;
    } else if (state.status !== "done") {
      runRef.current = null;
    }

    const run = runRef.current;
    if (reduce || !run) {
      runRef.current = state.status === "processing" ? run : null;
      setShown(state);
      return;
    }

    const fileName = run.fileName;
    const real = state.status === "processing" ? overallFraction(state.phase, state.fraction) : 1;
    let frame = 0;
    const tick = () => {
      const elapsed = performance.now() - run.start;
      const done = run.doneAt !== null;
      if (done && elapsed >= releaseAt(run.doneAt!)) {
        setShown(state);
        return;
      }
      const fill = shownFill(elapsed, real, done);
      setShown({ status: "processing", fileName, phase: phaseAt(fill), fraction: fill });
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [state]);

  return shown;
}
