/**
 * Timing for the page's own scroll jumps (Back to top, the hero buttons,
 * the jump to a new report). Pure, so it is unit tested; the DOM side is
 * in src/components/smoothScroll.ts.
 */

/** Shortest and longest jump, in ms. */
export const SCROLL_MIN_MS = 600;
export const SCROLL_MAX_MS = 1400;

/**
 * Longer distances take longer, but never more than SCROLL_MAX_MS: about
 * 900ms for two screens, so a jump reads as a glide rather than a cut.
 */
export function scrollDuration(distance: number): number {
  return Math.min(SCROLL_MAX_MS, SCROLL_MIN_MS + Math.abs(distance) * 0.15);
}

/** Ease-in-out (cubic): starts and ends gently. t and the result run 0 to 1. */
export function easeInOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}
