/**
 * The loading screen (src/components/intro/): the logo draws itself, the
 * wordmark rises under it, then the screen fades to the page.
 *
 * State lives on <html data-intro>:
 * - "play": it is running (set before first paint by introInitScript, which
 *   runs in the root layout's <head>);
 * - "skip": the visitor clicked or pressed a key (a quick fade);
 * - "done": it finished.
 * No attribute: no loading screen on this visit (reduced motion, the skip
 * mark below, or no JavaScript).
 *
 * Nothing here touches dataset contents. The site never writes storage.
 */

/** A sessionStorage mark that skips the loading screen. Only the UI tests set it (e2e/test.ts). */
export const INTRO_SEEN_KEY = "intro-seen";
export const INTRO_DONE_EVENT = "intro:done";

/**
 * Runs in <head> while the HTML is parsed, before anything paints, so the
 * page never flashes before the loading screen. Plays on every full load,
 * never with reduced motion. Must stay plain ES5 with no imports.
 */
export const introInitScript = `(function(){try{if(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(sessionStorage.getItem(${JSON.stringify(
  INTRO_SEEN_KEY,
)}))return;document.documentElement.setAttribute("data-intro","play")}catch(e){}})()`;

/** True while the loading screen is on screen. Client only. */
export function introRunning() {
  const state = document.documentElement.dataset.intro;
  return state === "play" || state === "skip";
}

/**
 * Calls `callback` once the loading screen has cleared, or right away when it
 * isn't running. Returns a cleanup that cancels the wait. Client only.
 */
export function whenIntroDone(callback: () => void) {
  if (!introRunning()) {
    callback();
    return () => {};
  }
  const handler = () => callback();
  window.addEventListener(INTRO_DONE_EVENT, handler, { once: true });
  return () => window.removeEventListener(INTRO_DONE_EVENT, handler);
}
