/**
 * Shared class names for the D · Mix look, so buttons, fields and panels
 * are styled in one place. Values come from the tokens in globals.css.
 * Focus rings come from the global :focus-visible rule.
 */

/** A panel: one section of the tool. Rounded and inner-lit. */
export const sheet = "rounded-card border border-line bg-surface p-4 shadow-panel sm:p-6";

/** Section heading inside a panel: condensed display caps. */
export const sheetHeading =
  "font-display text-2xl leading-tight font-bold tracking-display uppercase sm:text-3xl";

/** Shared button shape, with pressed and disabled states. Hover is per kind. */
const buttonBase =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control border px-4 py-2 font-semibold transition-[translate,background-color,border-color,box-shadow] duration-200 ease-settle hover:-translate-y-px active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:active:translate-y-0";

/**
 * The page's one main action at a time (Load a dataset, then Check fit):
 * magenta with a glow. Hover lightens it to the spec ink.
 */
export const buttonPrimary = `${buttonBase} border-accent bg-accent text-on-accent shadow-glow hover:border-spec hover:bg-spec`;

/** Every other action: a quiet raised button; hover hints magenta at the edge. */
export const buttonSecondary = `${buttonBase} border-line-strong bg-surface-b text-ink hover:border-accent`;

/**
 * Text inputs and selects. What the user types is their spec, so it is
 * written in magenta.
 */
export const field =
  "min-h-11 w-full rounded-control border border-line-strong bg-surface-b px-3 py-2 font-semibold text-spec transition-colors duration-200 hover:border-muted aria-invalid:border-2 aria-invalid:border-fail";

/** Group heading in the form: condensed caps over a hairline. */
export const ruling =
  "w-full border-b border-line pb-1 font-display text-lg leading-tight font-semibold tracking-rule uppercase text-ink";

/** Hints under labels. */
export const hint = "text-sm text-muted";

/** A value from the dataset: monospace on a raised chip, so it reads as data from the file. */
export const valueChip =
  "rounded-chip bg-surface-b px-1.5 py-0.5 font-mono text-xs break-words whitespace-pre-wrap";
