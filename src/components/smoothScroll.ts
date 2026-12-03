import { easeInOutCubic, scrollDuration } from "@/lib/scrollMath";

/*
 * The page's own scroll jumps, eased and a little slower than the browser's
 * smooth scroll (whose speed can't be set). Only jumps the page makes are
 * affected: wheel, touch and keyboard scrolling stay exactly as the
 * visitor's device sets them, and any of them cancels a jump in progress.
 * With reduced motion, jumps are instant.
 */

let cancelCurrent: (() => void) | null = null;

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Scroll the page to `top` (px), then call `onDone`. */
export function smoothScrollTo(top: number, onDone?: () => void) {
  cancelCurrent?.();
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const target = Math.max(0, Math.min(max, Math.round(top)));
  const start = window.scrollY;
  const distance = target - start;

  if (reducedMotion() || Math.abs(distance) < 2) {
    window.scrollTo({ top: target, behavior: "instant" });
    onDone?.();
    return;
  }

  const duration = scrollDuration(distance);
  let frame = 0;
  let begun: number | null = null;
  const inputs = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
  const stop = () => {
    cancelAnimationFrame(frame);
    for (const type of inputs) window.removeEventListener(type, stop);
    cancelCurrent = null;
  };
  // The visitor taking over cancels the jump.
  for (const type of inputs) window.addEventListener(type, stop, { passive: true });
  cancelCurrent = stop;

  const step = (now: number) => {
    begun ??= now;
    const t = (now - begun) / duration;
    window.scrollTo({ top: start + distance * easeInOutCubic(t), behavior: "instant" });
    if (t < 1) {
      frame = requestAnimationFrame(step);
    } else {
      stop();
      onDone?.();
    }
  };
  frame = requestAnimationFrame(step);
}

/**
 * Bring `element` into view like scrollIntoView, with the eased jump:
 * "start" respects its scroll-margin-top; "nearest" only scrolls if it is
 * not already fully on screen.
 */
export function scrollToElement(element: Element, block: "start" | "center" | "nearest" = "start", onDone?: () => void) {
  const measured = element.getBoundingClientRect();
  const lift = revealOffset(element);
  const box = { top: measured.top - lift, bottom: measured.bottom - lift, height: measured.height };
  const margin = parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
  const y = window.scrollY;
  let top: number;
  if (block === "center") {
    top = y + box.top - (window.innerHeight - box.height) / 2;
  } else if (block === "nearest") {
    if (box.top >= 0 && box.bottom <= window.innerHeight) {
      onDone?.();
      return;
    }
    top = box.top < 0 || box.height > window.innerHeight ? y + box.top - margin : y + box.bottom - window.innerHeight + margin;
  } else {
    top = y + box.top - margin;
  }
  smoothScrollTo(top, onDone);
}

/**
 * How far a scroll-reveal ancestor still sits below its resting place
 * (RevealOnScroll), so a jump aims where the element will settle.
 */
function revealOffset(element: Element): number {
  const host = element.closest("[data-reveal]");
  if (!host) return 0;
  const [, y] = getComputedStyle(host).translate.split(" ");
  return parseFloat(y ?? "0") || 0;
}
