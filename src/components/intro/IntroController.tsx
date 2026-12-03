"use client";

import { useEffect } from "react";
import { INTRO_DONE_EVENT } from "@/lib/intro";

/** A click (or tap) anywhere, or any key, skips. Scrolling doesn't, so a stray swipe can't cut it short. */
const SKIP_EVENTS = ["click", "keydown"] as const;
/** Keys that never skip on their own. */
const MODIFIERS = new Set(["Control", "Shift", "Alt", "Meta"]);
/** The overlay's own end (globals.css, about 1.85s); a safety net past it, measured from page load. */
const SAFETY_MS = 2600;

/**
 * Runs the loading screen's edges (the look and timeline are CSS):
 * - keeps the page still underneath while it plays;
 * - a click anywhere or a key press skips it (a quick fade); a held-down
 *   key (its auto-repeat) or a lone modifier doesn't;
 * - when it ends: marks it done, restores scrolling, and announces
 *   `intro:done` so the scroll reveal starts after it, not underneath.
 */
export function IntroController() {
  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.intro !== "play" && root.dataset.intro !== "skip") return;
    const overlay = document.querySelector<HTMLElement>("[data-intro-overlay]");
    const previousOverflow = root.style.overflow;
    let finished = false;

    const skip = (event: Event) => {
      // A refresh key (F5, Ctrl+R) still held as the page loads auto-repeats;
      // that, or a modifier on its own, shouldn't cut the intro short.
      if (event instanceof KeyboardEvent && (event.repeat || MODIFIERS.has(event.key))) return;
      if (root.dataset.intro === "play") root.dataset.intro = "skip";
    };
    const onAnimationEnd = (event: AnimationEvent) => {
      if (event.target === overlay && (event.animationName === "intro-out" || event.animationName === "intro-skip")) {
        finish();
      }
    };
    const release = () => {
      SKIP_EVENTS.forEach((type) => window.removeEventListener(type, skip));
      overlay?.removeEventListener("animationend", onAnimationEnd);
      window.clearTimeout(timer);
      root.style.overflow = previousOverflow;
    };
    function finish() {
      if (finished) return;
      finished = true;
      release();
      root.dataset.intro = "done";
      window.dispatchEvent(new Event(INTRO_DONE_EVENT));
    }

    root.style.overflow = "hidden";
    SKIP_EVENTS.forEach((type) => window.addEventListener(type, skip));
    overlay?.addEventListener("animationend", onAnimationEnd);
    const timer = window.setTimeout(finish, Math.max(0, SAFETY_MS - performance.now()));

    // On a slow device the CSS may already have finished before this code ran.
    if (!overlay || !overlay.getAnimations().some((animation) => animation.playState === "running")) finish();

    return () => {
      if (!finished) release();
    };
  }, []);

  return null;
}
