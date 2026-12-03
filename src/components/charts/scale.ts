/**
 * Chart geometry: pure functions, no React, so they are unit tested.
 */

/** Maps [d0, d1] onto [r0, r1]. A zero-width domain maps to the middle. */
export function linear(d0: number, d1: number, r0: number, r1: number): (x: number) => number {
  if (d1 === d0) return () => (r0 + r1) / 2;
  const k = (r1 - r0) / (d1 - d0);
  return (x) => r0 + (x - d0) * k;
}

/**
 * About `count` round tick values covering [min, max], stepping by 1, 2 or
 * 5 times a power of ten. The first and last ticks enclose the data.
 */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min === max) {
    if (min === 0) return [0, 1];
    const pad = Math.abs(min) * 0.1;
    return niceTicks(min - pad, max + pad, count);
  }
  // d3's rule: round the raw step to the nearest 1, 2, 5 or 10 (geometric midpoints).
  const raw = (max - min) / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(raw));
  const error = raw / power;
  const step = power * (error >= Math.sqrt(50) ? 10 : error >= Math.sqrt(10) ? 5 : error >= Math.sqrt(2) ? 2 : 1);
  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v < max + step / 2; v += step) {
    ticks.push(Number(v.toFixed(12)));
    if (ticks.length > 50) break;
  }
  if (ticks[ticks.length - 1] < max) ticks.push(Number((ticks[ticks.length - 1] + step).toFixed(12)));
  return ticks;
}

const full = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/**
 * Axis tick label: in full below 10,000 (0, 2,500, 7,500), compact once the
 * axis reaches it (10K, 1.5M). One style per axis, so pass the axis maximum.
 */
export function formatTick(value: number, axisMax: number): string {
  const v = value === 0 ? 0 : value; // normalizes -0
  return Math.abs(axisMax) >= 10_000 ? compact.format(v) : full.format(v);
}

/**
 * Rough width of a label in px at the chart's 12-13px text, used to decide
 * whether it fits inside a block. Deliberately generous (0.62em per
 * character) so a label is dropped rather than clipped.
 */
export function estimateTextWidth(text: string, fontPx = 13): number {
  return text.length * fontPx * 0.62;
}

/** SVG path of a donut slice from angle a0 to a1 (radians, 0 = 12 o'clock, clockwise). */
export function donutSlice(cx: number, cy: number, outer: number, inner: number, a0: number, a1: number): string {
  // A full circle as one arc collapses to nothing; split it in two.
  if (a1 - a0 >= Math.PI * 2 - 1e-9) {
    const mid = a0 + Math.PI;
    return `${donutSlice(cx, cy, outer, inner, a0, mid)} ${donutSlice(cx, cy, outer, inner, mid, a1)}`;
  }
  const point = (r: number, a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)].map((n) => n.toFixed(2)).join(" ");
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return [
    `M ${point(outer, a0)}`,
    `A ${outer} ${outer} 0 ${large} 1 ${point(outer, a1)}`,
    `L ${point(inner, a1)}`,
    `A ${inner} ${inner} 0 ${large} 0 ${point(inner, a0)}`,
    "Z",
  ].join(" ");
}

/** Share of a total as a percent string with one decimal, never hiding a non-zero share as 0. */
export function share(part: number, total: number): string {
  if (total === 0 || part === 0) return "0%";
  const pct = (part / total) * 100;
  if (pct < 0.1) return "<0.1%";
  if (pct > 99.9 && part !== total) return ">99.9%";
  return `${Number(pct.toFixed(1))}%`;
}

/** Index of the value in `xs` (sorted ascending) closest to `x`. */
export function nearestIndex(xs: readonly number[], x: number): number {
  let lo = 0;
  let hi = xs.length - 1;
  if (hi < 0) return -1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  if (lo > 0 && Math.abs(xs[lo - 1] - x) <= Math.abs(xs[lo] - x)) return lo - 1;
  return lo;
}

/**
 * A column with a rounded data end (radius up to 4px) and a square base:
 * rounded at the top for values above the baseline, at the bottom below it.
 */
export function columnPath(x: number, top: number, w: number, h: number, down = false, radius = 4): string {
  const r = Math.max(0, Math.min(radius, w / 2, h));
  if (h <= 0 || w <= 0) return "";
  if (down) {
    const b = top + h;
    return `M${x},${top} H${x + w} V${b - r} Q${x + w},${b} ${x + w - r},${b} H${x + r} Q${x},${b} ${x},${b - r} Z`;
  }
  return `M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${top + h} Z`;
}
