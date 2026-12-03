"use client";

import { copy } from "@/content/copy";
import { useToolActions } from "./ToolActions";
import { buttonPrimary, buttonSecondary } from "./ui";

const t = copy.hero;

/** The page's opening: the promise, the two ways in, and the privacy badge. */
export function Hero() {
  const { chooseFile, showSamples } = useToolActions();

  return (
    <div className="mx-auto flex max-w-4xl flex-col items-center pt-10 pb-12 text-center sm:pt-16 lg:pt-20">
      <div aria-hidden="true" className="mb-5 h-0.75 w-12 bg-accent" />
      <h1 className="font-display text-hero font-bold tracking-display uppercase text-balance">
        {t.headline.before}
        <em className="text-spec not-italic">{t.headline.mark}</em>
        {t.headline.after}
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-pretty text-muted sm:text-xl">{t.lead}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={chooseFile} className={`${buttonPrimary} px-5`}>
          <UploadIcon />
          {t.load}
        </button>
        <button type="button" onClick={showSamples} className={`${buttonSecondary} px-5`}>
          {t.sample}
        </button>
      </div>
      <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-3 py-1 text-sm text-muted">
        <span aria-hidden="true" className="size-2 rounded-full bg-pass shadow-live" />
        {copy.page.badge}
      </p>
    </div>
  );
}

function UploadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 16V5m0 0-4.5 4.5M12 5l4.5 4.5M5 20h14" />
    </svg>
  );
}

/**
 * "How it works": three numbered steps down a vertical line. Each step rises
 * in as it scrolls into view (the `reveal` utility in globals.css); without
 * support for scroll-driven animation, or with reduced motion, they simply show.
 */
export function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works" className="mx-auto w-full max-w-2xl pb-14">
      <h2
        id="how-it-works"
        className="mb-8 text-center font-display text-display font-bold tracking-display uppercase"
      >
        {t.stepsHeading}
      </h2>
      <ol>
        {t.steps.map((step, i) => (
          <li
            key={step.title}
            className="reveal relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 pb-10 last:pb-0 before:absolute before:top-12 before:bottom-1 before:left-5.25 before:w-0.5 before:rounded-full before:bg-line last:before:hidden"
          >
            <span
              aria-hidden="true"
              className="grid size-11 place-items-center rounded-full border-2 border-accent bg-surface font-display text-lg font-bold text-spec shadow-panel"
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="min-w-0 rounded-card border border-line bg-surface p-5 shadow-panel">
              <h3 className="font-display text-2xl leading-tight font-bold tracking-display uppercase">
                {step.title}
              </h3>
              <p className="mt-1 text-muted">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
