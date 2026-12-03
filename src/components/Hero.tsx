"use client";

import Image from "next/image";
import { copy } from "@/content/copy";
import { useToolActions } from "./ToolActions";
import { buttonPrimary, buttonSecondary } from "./ui";
import { reveal } from "./reveal";

const t = copy.hero;

/** The page's opening: the promise, the two ways in, and the privacy facts. */
export function Hero() {
  const { chooseFile, showSamples } = useToolActions();

  return (
    <div className="mx-auto flex min-h-[calc(100svh-var(--spacing-header))] max-w-4xl flex-col items-center justify-center py-10 text-center">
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
      <PrivacyFacts />
    </div>
  );
}

/**
 * Three plain facts in a row, each with a line icon; hairline dividers from
 * 40rem, and a centred wrap on phones.
 */
function PrivacyFacts() {
  const f = copy.page.facts;
  const facts = [
    { text: f.browser, icon: <path d="M3 5h18v14H3zM3 9h18M6 7h.01M8.5 7h.01" /> },
    { text: f.uploads, icon: <path d="M12 15V5m0 0L8 9m4-4 4 4M5 19h14M4 4l16 16" /> },
    { text: f.saved, icon: <path d="M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3ZM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 4l16 16" /> },
  ];
  return (
    <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted sm:gap-x-0">
      {facts.map(({ text, icon }) => (
        <li key={text} className="group/fact inline-flex items-center gap-2 sm:border-l sm:border-line sm:px-4 sm:first:border-l-0">
          <svg
            viewBox="0 0 24 24"
            className="size-4 shrink-0 text-ink transition-[translate] duration-200 ease-settle motion-safe:group-hover/fact:-translate-y-0.5"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            {icon}
          </svg>
          {text}
        </li>
      ))}
    </ul>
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

/** One illustration per step, drawn in Figma ("Datassentials – How it works illustrations"). */
const STEP_ILLUSTRATIONS = [
  "/illustrations/step-1-load.svg",
  "/illustrations/step-2-need.svg",
  "/illustrations/step-3-verdict.svg",
] as const;

/**
 * "How it works": three numbered steps down a vertical line. The heading and
 * then each step rise in as they scroll into view (RevealOnScroll).
 */
export function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works" className="mx-auto mt-section w-full max-w-2xl">
      <h2
        {...reveal(0)}
        id="how-it-works"
        className="mb-8 text-center font-display text-display font-bold tracking-display uppercase"
      >
        {t.stepsHeading}
      </h2>
      <ol>
        {t.steps.map((step, i) => (
          <li
            key={step.title}
            {...reveal(i + 1)}
            className="group/step relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 pb-10 last:pb-0 before:absolute before:top-12 before:bottom-1 before:left-5.25 before:w-0.5 before:rounded-full before:bg-line last:before:hidden"
          >
            <span
              aria-hidden="true"
              className="grid size-11 place-items-center rounded-full border-2 border-accent bg-surface font-display text-lg font-bold text-spec shadow-panel transition-colors duration-200 ease-settle group-hover/step:border-ink group-hover/step:bg-ink group-hover/step:text-surface"
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="flex min-w-0 flex-col gap-4 rounded-card border border-line bg-surface p-5 shadow-panel transition-[translate,border-color] duration-200 ease-settle group-hover/step:border-line-strong motion-safe:group-hover/step:-translate-y-0.5 sm:flex-row sm:items-center">
              {/* Decorative: the title and text say the same thing. Above the text on phones, beside it from 40rem. */}
              <Image
                src={STEP_ILLUSTRATIONS[i]}
                alt=""
                width={360}
                height={240}
                unoptimized
                className="h-auto w-full max-w-72 self-center sm:order-last sm:w-44 sm:shrink-0"
              />
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-2xl leading-tight font-bold tracking-display uppercase">
                  {step.title}
                </h3>
                <p className="mt-1 text-muted">{step.body}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
