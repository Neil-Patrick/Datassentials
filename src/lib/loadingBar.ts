import type { AnalysisPhase } from "./analyze";

/**
 * The loading bar shown while a file is analyzed. Every load shows it filling
 * to 100%, even when the analysis is instant, so loading reads as one clear
 * "loading, then done" moment:
 * - it never runs ahead of the real progress;
 * - it takes at least FILL_MS to fill, so an instant file still shows it;
 * - once full it holds for HOLD_MS, then the results appear.
 * So the bar adds at most FILL_MS + HOLD_MS to a load, and nothing to a load
 * that already takes longer than FILL_MS beyond the short hold.
 */
export const FILL_MS = 1000;
export const HOLD_MS = 150;

/**
 * Where each phase sits on the overall bar. The worker reports progress per
 * phase; these spans turn it into one bar. They are rough weights, not
 * measurements, so the bar shows no percentage in text.
 */
const SPANS: Record<AnalysisPhase, [start: number, end: number]> = {
  reading: [0, 0.05],
  parsing: [0.05, 0.6],
  profiling: [0.6, 0.9],
  duplicates: [0.9, 1],
};

/** The real progress across all phases, 0..1. An unknown fraction counts as the phase's start. */
export function overallFraction(phase: AnalysisPhase, fraction: number | null): number {
  const [start, end] = SPANS[phase];
  const f = fraction === null ? 0 : Math.min(1, Math.max(0, fraction));
  return start + (end - start) * f;
}

/** The phase whose span holds `fill`, so the status line moves with the bar. */
export function phaseAt(fill: number): AnalysisPhase {
  if (fill < SPANS.parsing[0]) return "reading";
  if (fill < SPANS.profiling[0]) return "parsing";
  if (fill < SPANS.duplicates[0]) return "profiling";
  return "duplicates";
}

/**
 * The bar's fill, 0..1, `elapsedMs` after the load started. `real` is the
 * overall real progress; once the analysis is `done`, only time holds it back.
 */
export function shownFill(elapsedMs: number, real: number, done: boolean): number {
  const time = Math.min(1, Math.max(0, elapsedMs / FILL_MS));
  return done ? time : Math.min(time, Math.min(1, Math.max(0, real)));
}

/** When the results may show, in ms after the load started: the bar is full, then a short hold. */
export function releaseAt(doneElapsedMs: number): number {
  return Math.max(doneElapsedMs, FILL_MS) + HOLD_MS;
}
