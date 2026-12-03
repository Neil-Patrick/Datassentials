"use client";

import { useEffect, useRef } from "react";
import { thumbGeometry } from "@/lib/scrollMath";

/** How long the thumb stays after scrolling stops, in ms. */
const HIDE_AFTER_MS = 1000;

/**
 * The page's scroll position, shown only while it scrolls: a slim rounded
 * thumb on the right edge that fades out a second after scrolling stops
 * (the page's own scrollbar is hidden in globals.css). Decorative only: it
 * takes no pointer events and is hidden from assistive technology; wheel,
 * touch, keys and Back to top do the scrolling. With reduced motion the
 * global rule removes the fade.
 */
export function ScrollIndicator() {
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trackEl = track.current;
    const thumbEl = thumb.current;
    if (!trackEl || !thumbEl) return;
    let frame = 0;
    let hide: number | undefined;

    // Written straight to the DOM: no React render per scroll frame.
    const place = () => {
      frame = 0;
      const { size, offset } = thumbGeometry(
        window.scrollY,
        window.innerHeight,
        document.documentElement.scrollHeight,
        trackEl.clientHeight,
      );
      thumbEl.style.height = `${size}px`;
      thumbEl.style.translate = `0 ${offset}px`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    const onScroll = () => {
      schedule();
      thumbEl.dataset.shown = "";
      window.clearTimeout(hide);
      hide = window.setTimeout(() => delete thumbEl.dataset.shown, HIDE_AFTER_MS);
    };

    // The page grows when a file loads, so follow its height as well.
    const resize = new ResizeObserver(schedule);
    resize.observe(document.body);
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(hide);
      resize.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div
      ref={track}
      aria-hidden="true"
      data-scroll-indicator=""
      className="pointer-events-none fixed top-0.75 right-0.75 bottom-0.75 z-50 w-1.5"
    >
      <div
        ref={thumb}
        className="h-0 w-full rounded-full bg-line-strong opacity-0 transition-opacity duration-200 ease-settle data-shown:opacity-100"
      />
    </div>
  );
}
