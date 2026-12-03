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

/** "How it works": three numbered steps leading into the tool. */
export function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works" className="pb-10">
      <h2 id="how-it-works" className="sr-only">
        {t.stepsHeading}
      </h2>
      <ol className="grid gap-4 md:grid-cols-3">
        {t.steps.map((step, i) => (
          <li key={step.title} className="rounded-card border border-line bg-surface-a p-5">
            <span aria-hidden="true" className="font-display text-lg font-bold tracking-rule text-muted">
              {String(i + 1).padStart(2, "0")}
            </span>
            <h3 className="mt-1 font-display text-2xl leading-tight font-bold tracking-display uppercase">
              {step.title}
            </h3>
            <p className="mt-1 text-muted">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
