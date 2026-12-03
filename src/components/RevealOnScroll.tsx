"use client";

import { useEffect } from "react";
import { introRunning, whenIntroDone } from "@/lib/intro";

/**
 * Sections rise in as they scroll into view: every element marked
 * `data-reveal` starts faded and 24px low, then settles once about 15% of
 * it is on screen, `--reveal-i` × 80ms after its neighbours (the CSS is in
 * globals.css). It plays once per element.
 *
 * Nothing is hidden until this has run (`data-reveal-ready` on <html>), so
 * without JavaScript, or with reduced motion (the CSS only applies under
 * no-preference), everything simply shows. Elements already on screen when
 * it starts are revealed at once, so nothing visible blinks out. When the
 * loading screen plays, it waits for it to clear and the first sections rise
 * in as it fades (src/lib/intro.ts).
 */
export function RevealOnScroll() {
  useEffect(() => {
    const root = document.documentElement;
    const targets = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
    const reveal = (el: Element) => el.setAttribute("data-revealed", "");
    let observer: IntersectionObserver | undefined;

    // Behind the loading screen, hide everything now (it covers the page),
    // and let even the first sections rise in as it clears.
    const behindIntro = introRunning();
    if (behindIntro) root.setAttribute("data-reveal-ready", "");

    const start = () => {
      if (!behindIntro) {
        for (const el of targets) {
          const box = el.getBoundingClientRect();
          if (box.top < window.innerHeight && box.bottom > 0) reveal(el);
        }
        root.setAttribute("data-reveal-ready", "");
      }
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            reveal(entry.target);
            observer?.unobserve(entry.target);
          }
        },
        { threshold: 0.15, rootMargin: "0px 0px -10% 0px" },
      );
      for (const el of targets) if (!el.hasAttribute("data-revealed")) observer.observe(el);
    };
    const cancel = whenIntroDone(start);

    return () => {
      cancel();
      observer?.disconnect();
      root.removeAttribute("data-reveal-ready");
    };
  }, []);

  return null;
}
