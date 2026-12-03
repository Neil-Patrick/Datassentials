/**
 * Keyboard movement in a list where some options are disabled, for the
 * custom chart-type dropdown. Pure, so the rules are unit tested.
 */

/** The next enabled index from `from` in `step`'s direction, or `from` if there is none. */
export function nextEnabled(disabled: boolean[], from: number, step: 1 | -1): number {
  for (let i = from + step; i >= 0 && i < disabled.length; i += step) {
    if (!disabled[i]) return i;
  }
  return from;
}

/** The first (or last) enabled index, or -1 if every option is disabled. */
export function edgeEnabled(disabled: boolean[], edge: "first" | "last"): number {
  if (edge === "first") return disabled.findIndex((d) => !d);
  return disabled.findLastIndex((d) => !d);
}

/**
 * Type-to-find: the enabled option whose label starts with `query`
 * (ignoring case), searching after `from` and wrapping round. A single
 * letter typed again moves on to the next match; a longer query may stay
 * on the current option while it still matches. Returns -1 when nothing
 * matches.
 */
export function typeahead(labels: string[], disabled: boolean[], query: string, from: number): number {
  const q = query.toLocaleLowerCase();
  if (!q) return -1;
  const n = labels.length;
  const offset = q.length === 1 ? 1 : 0;
  for (let k = 0; k < n; k++) {
    const i = (((from + offset + k) % n) + n) % n;
    if (!disabled[i] && labels[i].toLocaleLowerCase().startsWith(q)) return i;
  }
  return -1;
}
