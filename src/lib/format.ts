/**
 * Display formatting shared by the UI and report exports. Formatting never
 * hides a non-zero value as zero or a partial value as complete.
 */

const grouped = new Intl.NumberFormat("en", { maximumFractionDigits: 4 });
const short = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const integerFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

/** Whole numbers with grouping, e.g. 1,234,567. */
export function formatCount(n: number): string {
  return integerFormat.format(n);
}

/**
 * Up to 4 decimals with grouping. Values too small or too large to read
 * that way use scientific notation, so 1e-7 never shows as 0.
 */
export function formatNumber(x: number): string {
  if (!Number.isFinite(x)) return String(x);
  const abs = Math.abs(x);
  if (abs !== 0 && (abs < 1e-4 || abs >= 1e15)) return x.toExponential(3);
  return grouped.format(x === 0 ? 0 : x); // normalizes -0
}

/**
 * Up to 2 decimals with grouping, for chart labels and tooltips (the chart's
 * table keeps formatNumber's 4). Values that would round to 0 use
 * scientific notation instead, so a small average never reads as 0.
 */
export function formatShort(x: number): string {
  if (!Number.isFinite(x)) return String(x);
  const abs = Math.abs(x);
  if (abs !== 0 && (abs < 0.005 || abs >= 1e15)) return x.toExponential(2);
  return short.format(x === 0 ? 0 : x);
}

/**
 * Percent (0-100) with one decimal. Values that would round to 0 or 100
 * without being exactly 0 or 100 show as "<0.1%" or ">99.9%".
 */
export function formatPercent(pct: number): string {
  if (pct === 0) return "0%";
  if (pct === 100) return "100%";
  if (pct < 0.05) return "<0.1%";
  if (pct >= 99.95) return ">99.9%";
  return `${pct.toFixed(1)}%`;
}

/** File size in KB or MB, one decimal. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
