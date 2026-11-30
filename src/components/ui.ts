/**
 * Shared class names for the Field book look, so buttons, fields and sheets
 * are styled in one place. Values come from the tokens in globals.css.
 * Focus rings come from the global :focus-visible rule.
 */

/** A sheet of the field book: one section of the tool. */
export const sheet = "rounded-sheet border border-rule bg-surface p-4 sm:p-6";

/** Section heading inside a sheet. */
export const sheetHeading = "text-lg font-semibold leading-snug";

const buttonBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-sheet border-2 px-4 py-2 font-semibold";

/** The one main action in a sheet (Choose file, Check fit). */
export const buttonPrimary = `${buttonBase} border-accent bg-accent text-on-accent`;

/** Every other action: outlined in graphite. */
export const buttonSecondary = `${buttonBase} border-ink bg-surface text-ink`;

/**
 * Text inputs and selects. What the user types is their requirement, so it
 * is written in blue ink.
 */
export const field =
  "min-h-11 w-full rounded-sheet border border-rule-strong bg-surface px-3 py-2 font-semibold text-req aria-invalid:border-2 aria-invalid:border-fail";

/**
 * Group heading in the form: tracked caps over a heavy rule, like a printed
 * ruling. Full ink and bold, so it reads above the field labels it groups.
 */
export const ruling =
  "w-full border-b-2 border-ink pb-1 text-sm font-bold uppercase tracking-rule text-ink";

/** Hints under labels. */
export const hint = "text-sm text-muted";
