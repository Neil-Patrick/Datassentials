import { copy } from "@/content/copy";
import { Logo } from "../Logo";
import { IntroController } from "./IntroController";

/**
 * The loading screen. An inline script in the root layout's <head> decides
 * before first paint whether it plays (every full load, motion allowed;
 * src/lib/intro.ts), so the page never flashes first. Rendered first in
 * <body>. The timeline is CSS (globals.css, "Loading screen"), about 1.85s:
 * the sheet's grid cells trace in one after another, the verdict column fills
 * (fit, warning, not fit), the wordmark rises under it, then the screen fades
 * to the page. A click or any key skips it. Decorative for assistive
 * technology: the page says all of this too.
 */
export function IntroLoader() {
  const w = copy.page.wordmark;
  return (
    <>
      <div aria-hidden="true" className="intro fixed inset-0 z-60 place-items-center bg-bg" data-intro-overlay>
        <div className="flex flex-col items-center gap-5">
          <Logo className="intro-logo size-24 sm:size-32" />
          <p className="intro-wordmark font-display text-4xl font-bold tracking-rule uppercase sm:text-5xl">
            {w.before}
            <span className="text-accent">{w.mark}</span>
            {w.after}
          </p>
        </div>
      </div>
      <IntroController />
    </>
  );
}
