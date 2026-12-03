"use client";

import { useEffect, useState } from "react";
import { copy } from "@/content/copy";
import { smoothScrollTo } from "./smoothScroll";

/**
 * A floating "Back to top" button, shown once the visitor is past halfway
 * down the page. It glides to the top, then moves focus to the headline so
 * keyboard and screen reader users start again from the top too.
 * Hidden, it is also out of the tab order and the accessibility tree.
 */
export function BackToTop() {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setShown(max > 0 && window.scrollY > max / 2);
    };
    // The page grows when a file loads, so watch its height as well as the scroll.
    const resize = new ResizeObserver(update);
    resize.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, []);

  function toTop() {
    smoothScrollTo(0, () => {
      const heading = document.querySelector<HTMLElement>("h1");
      if (!heading) return;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    });
  }

  return (
    <button
      type="button"
      onClick={toTop}
      aria-label={copy.page.backToTop}
      className={`fixed right-4 bottom-4 z-40 inline-flex size-12 cursor-pointer items-center justify-center rounded-control border border-line-strong bg-surface-b text-ink shadow-panel transition-[opacity,translate,visibility,border-color] duration-200 ease-settle hover:-translate-y-0.5 hover:border-accent sm:right-6 sm:bottom-6 ${
        shown ? "visible translate-y-0 opacity-100" : "invisible translate-y-2 opacity-0"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M12 19V5m0 0-6 6m6-6 6 6" />
      </svg>
    </button>
  );
}
