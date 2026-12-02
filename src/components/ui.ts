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

const buttonBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control border px-4 py-2 font-semibold";

/** The one main action in a panel (Choose file, Check fit): magenta with a glow. */
export const buttonPrimary = `${buttonBase} border-accent bg-accent text-on-accent shadow-glow`;

/** Every other action: a quiet raised button. */
export const buttonSecondary = `${buttonBase} border-line-strong bg-surface-b text-ink`;

/**
 * Text inputs and selects. What the user types is their spec, so it is
 * written in magenta.
 */
export const field =
  "min-h-11 w-full rounded-control border border-line-strong bg-surface-b px-3 py-2 font-semibold text-spec aria-invalid:border-2 aria-invalid:border-fail";

/** Group heading in the form: condensed caps over a hairline. */
export const ruling =
  "w-full border-b border-line pb-1 font-display text-lg leading-tight font-semibold tracking-rule uppercase text-ink";

/** Hints under labels. */
export const hint = "text-sm text-muted";
