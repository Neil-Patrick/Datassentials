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

/** The overlay scroll thumb is never shorter than this, in px. */
export const THUMB_MIN_PX = 32;

/**
 * Size and position of the overlay scroll thumb (ScrollIndicator.tsx), in
 * px within a track of `trackHeight`. Its length is the visible share of the
 * page; its offset follows the scroll. A page that doesn't scroll gets no
 * thumb (size 0).
 */
export function thumbGeometry(
  scrollY: number,
  viewportHeight: number,
  pageHeight: number,
  trackHeight: number,
  minThumb: number = THUMB_MIN_PX,
): { size: number; offset: number } {
  const scrollable = pageHeight - viewportHeight;
  if (scrollable <= 1 || trackHeight <= 0) return { size: 0, offset: 0 };
  const size = Math.min(trackHeight, Math.max(minThumb, (trackHeight * viewportHeight) / pageHeight));
  const progress = Math.min(1, Math.max(0, scrollY / scrollable));
  return { size, offset: (trackHeight - size) * progress };
}

