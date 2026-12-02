"use client";

import { copy } from "@/content/copy";
import type { CheckStatus } from "@/lib/types";
import { STATUS_INK, StatusIcon } from "./FitReportView";
import { useToolActions } from "./ToolActions";
import { buttonPrimary, buttonSecondary } from "./ui";

const t = copy.hero;

/** Meter segment per status: pass solid, warn single-hatched, fail cross-hatched. */
const SEGMENT: Record<CheckStatus, string> = {
  pass: "bg-pass",
  warn: "hatch-warn",
  fail: "hatch-fail",
};

const ORDER: CheckStatus[] = ["pass", "warn", "fail"];

/** The page's opening: promise, the two ways in, and an example verdict. */
export function Hero() {
  const { chooseFile, showSamples } = useToolActions();

  return (
    <div className="grid items-center gap-10 pt-10 pb-10 sm:pt-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:pt-20">
      <div className="min-w-0">
        <div aria-hidden="true" className="mb-5 h-0.75 w-12 bg-accent" />
        <h1 className="font-display text-hero font-bold tracking-display uppercase text-balance">
          {t.headline.before}
          <em className="text-spec not-italic">{t.headline.mark}</em>
          {t.headline.after}
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted sm:text-xl">{t.lead}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={chooseFile} className={`${buttonPrimary} px-5`}>
            <UploadIcon />
            {t.load}
          </button>
          <button type="button" onClick={showSamples} className={`${buttonSecondary} px-5`}>
            {t.sample}
          </button>
        </div>
      </div>
      <ExampleVerdict />
    </div>
  );
}

/** A real result from the churn sample (see copy.hero.example), shown as proof. */
function ExampleVerdict() {
  const { verdict, counts, caption } = t.example;
  const status: CheckStatus = "fail";
  const segments = ORDER.flatMap((s) => Array.from({ length: counts[s] }, () => s));

  return (
    <figure className="min-w-0">
      <div className="grid gap-4 rounded-card border border-line-strong bg-surface p-5 shadow-panel sm:p-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <StatusIcon status={status} className={`size-9 shrink-0 ${STATUS_INK[status]}`} />
          <p className="font-display text-display font-bold tracking-display uppercase">
            {copy.report.verdicts[verdict]}
          </p>
          <span
            aria-hidden="true"
            className={`ml-auto rounded-chip border-2 border-current px-2 py-1 text-xs font-extrabold tracking-rule uppercase ${STATUS_INK[status]}`}
          >
            {copy.report.stamps[verdict]}
          </span>
        </div>
        {/* Decorative: the legend below states the same counts in text. */}
        <div aria-hidden="true" className="flex h-3 gap-1">
          {segments.map((s, i) => (
            <span key={i} className={`flex-1 rounded-full ${SEGMENT[s]}`} />
          ))}
        </div>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {ORDER.map((s) => (
            <span key={s} className={`inline-flex items-center gap-1.5 font-semibold ${STATUS_INK[s]}`}>
              <StatusIcon status={s} className="size-4 shrink-0" />
              {copy.report.count(s, counts[s])}
            </span>
          ))}
        </p>
        <p className="text-muted">{copy.report.nextStep(verdict, counts)}</p>
      </div>
      <figcaption className="mt-3 text-sm text-muted">{caption}</figcaption>
    </figure>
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
            <span aria-hidden="true" className="font-mono text-sm tracking-rule text-spec">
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
