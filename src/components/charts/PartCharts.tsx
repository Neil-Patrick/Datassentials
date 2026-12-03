"use client";

import { useState } from "react";
import { Tooltip, useMarkCursor } from "./ChartFrame";
import { donutSlice, estimateTextWidth, share } from "./scale";

/*
 * Charts of categories: horizontal bars (one series, chart blue), and two
 * part-to-whole forms (a tall segmented bar and a donut) in the four chart
 * hues, always in the same order, with "Other" in light gray. Text never
 * takes a data colour: legends and values use the text inks, and a label
 * inside a coloured block uses ink or white, whichever passes contrast.
 */

/** Fills for parts in order; "Other" is always PART_OTHER. Keep in step with globals.css. */
const PART_BG = ["bg-data-1", "bg-data-2", "bg-data-3", "bg-data-4"];
const PART_FILL = ["fill-data-1", "fill-data-2", "fill-data-3", "fill-data-4"];
/** Ink on blue, orange and aqua (4.8:1, 6.8:1, 7.8:1); white on violet (5.6:1). */
const PART_INK = ["text-ink", "text-ink", "text-surface", "text-ink"];

export interface Part {
  label: string;
  count: number;
  /** The combined "Other" part. */
  other?: boolean;
}

function partStyle(part: Part, index: number) {
  return part.other
    ? { bg: "bg-data-other", fill: "fill-data-other", ink: "text-ink" }
    : { bg: PART_BG[index % 4], fill: PART_FILL[index % 4], ink: PART_INK[index % 4] };
}

function Legend({ parts, total, withNumbers }: { parts: Part[]; total: number; withNumbers: boolean }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm" aria-hidden="true">
      {parts.map((p, i) => (
        <li key={i} className="inline-flex min-w-0 items-center gap-2">
          <span className={`size-3 shrink-0 rounded-sm ${partStyle(p, i).bg}`} />
          <span className="min-w-0 break-words">{p.label}</span>
          {withNumbers && <span className="text-muted">{share(p.count, total)}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Block positions in px: widths proportional to counts, with 2px gaps between. */
function layoutBlocks(parts: Part[], total: number, width: number) {
  const usable = width - (parts.length - 1) * 2;
  const blocks: { part: Part; left: number; px: number }[] = [];
  let left = 0;
  for (const part of parts) {
    const px = (usable * part.count) / total;
    blocks.push({ part, left, px });
    left += px + 2;
  }
  return blocks;
}

/** Slice angles in radians, clockwise from 12 o'clock. */
function layoutSlices(parts: Part[], total: number) {
  const slices: { part: Part; a0: number; a1: number }[] = [];
  let angle = 0;
  for (const part of parts) {
    const a0 = angle;
    angle += (part.count / total) * Math.PI * 2;
    slices.push({ part, a0, a1: angle });
  }
  return slices;
}

// ---------------------------------------------------------------------------
// Horizontal bars (categories, or a value per group)
// ---------------------------------------------------------------------------

export interface BarItem {
  label: string;
  /** null: no value to show (an average over no rows). */
  value: number | null;
  other?: boolean;
}

export interface BarChartProps {
  items: BarItem[];
  formatValue: (v: number) => string;
  noValue: string;
  label: string;
}

/**
 * HTML rather than SVG, so long labels wrap. Bars are 20px thick with a
 * rounded data end and a square baseline, and grow either side of zero.
 * Every value is printed at the end of its row. On phones the label and
 * value sit above the bar.
 */
export function BarChart({ items, formatValue, noValue, label }: BarChartProps) {
  const values = items.flatMap((i) => (i.value === null ? [] : [i.value]));
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const span = hi - lo || 1;
  const zero = ((0 - lo) / span) * 100;
  const describe = (i: number) => `${items[i].label}: ${items[i].value === null ? noValue : formatValue(items[i].value!)}`;
  const cursor = useMarkCursor(items.length, describe);

  return (
    <div role="img" aria-label={label} className="rounded-control" {...cursor.focusProps}>
      <ul className="flex flex-col" aria-hidden="true">
        {items.map((item, i) => {
          const v = item.value;
          const left = v === null ? zero : v >= 0 ? zero : ((v - lo) / span) * 100;
          const width = v === null ? 0 : (Math.abs(v) / span) * 100;
          return (
            <li
              key={i}
              onPointerEnter={() => cursor.setActive(i)}
              className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-chip px-1 py-1.5 sm:grid-cols-[minmax(6rem,14rem)_minmax(0,1fr)_auto] ${cursor.active === i ? "bg-surface-b" : ""}`}
            >
              <span className="col-start-1 row-start-1 min-w-0 text-sm break-words">{item.label}</span>
              <span className="relative col-span-2 col-start-1 row-start-2 h-5 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                {v !== null && width > 0 && (
                  <span
                    className={`absolute inset-y-0 ${item.other ? "bg-data-other" : "bg-data-1"} ${v >= 0 ? "rounded-r" : "rounded-l"}`}
                    style={{ left: `${left}%`, width: `max(2px, ${width}%)` }}
                  />
                )}
                {lo < 0 && <span className="absolute inset-y-0 w-px bg-line-strong" style={{ left: `${zero}%` }} />}
              </span>
              <span className="col-start-2 row-start-1 text-right text-sm font-semibold whitespace-nowrap sm:col-start-3">
                {v === null ? <span className="font-normal text-muted">{noValue}</span> : formatValue(v)}
              </span>
            </li>
          );
        })}
      </ul>
      {cursor.extras}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Part-to-whole bar
// ---------------------------------------------------------------------------

export interface PartsProps {
  width: number;
  parts: Part[];
  /** Plain count, e.g. "1,431". */
  formatCount: (n: number) => string;
  /** The word under the donut's total, e.g. "rows". */
  unitWord: (n: number) => string;
  label: string;
}

/**
 * One whole split into parts: a 28px bar of blocks separated by 2px gaps,
 * each block's share printed inside at its leading edge when it fits. A
 * block too narrow for its share prints none; hover, the keyboard and the
 * table still give it. The legend names the parts in block order.
 */
export function PartsBar({ width, parts, formatCount, label }: Omit<PartsProps, "unitWord">) {
  const total = parts.reduce((s, p) => s + p.count, 0);
  const shown = parts.filter((p) => p.count > 0);
  const describe = (i: number) => `${shown[i].label}: ${formatCount(shown[i].count)}, ${share(shown[i].count, total)}`;
  const cursor = useMarkCursor(shown.length, describe);
  const blocks = layoutBlocks(shown, total, width);
  const active = cursor.active;

  return (
    <div className="relative flex flex-col gap-3">
      <div role="img" aria-label={label} className="flex h-7 gap-0.5 rounded-control" {...cursor.focusProps}>
        {blocks.map(({ part, px }, i) => {
          const style = partStyle(part, parts.indexOf(part));
          const text = share(part.count, total);
          const fits = estimateTextWidth(text) + 12 <= px;
          return (
            <div
              key={i}
              aria-hidden="true"
              onPointerEnter={() => cursor.setActive(i)}
              className={`flex min-w-0.5 items-center rounded px-1.5 text-sm font-bold ${style.bg} ${style.ink} ${active !== null && active !== i ? "opacity-70" : ""}`}
              style={{ width: px }}
            >
              {fits && text}
            </div>
          );
        })}
      </div>
      <Legend parts={parts} total={total} withNumbers={false} />
      {active !== null && blocks[active] && (
        <Tooltip
          x={blocks[active].left + blocks[active].px / 2}
          // Below the 28px bar (Tooltip draws 64px above y), so it never hides the block it describes.
          y={28 + 8 + 64}
          width={width}
          value={`${formatCount(shown[active].count)} · ${share(shown[active].count, total)}`}
          label={shown[active].label}
        />
      )}
      {cursor.extras}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Donut
// ---------------------------------------------------------------------------

/**
 * A donut, slices clockwise from 12 o'clock in part order, separated by 2px
 * surface gaps. Angles are hard to compare, so the legend beside it gives
 * every share in numbers, and the centre gives the total.
 */
export function PieChart({ width, parts, formatCount, unitWord, label }: PartsProps) {
  const total = parts.reduce((s, p) => s + p.count, 0);
  const shown = parts.filter((p) => p.count > 0);
  const size = Math.min(width, 240);
  const outer = size / 2 - 2;
  const inner = outer * 0.6;
  const c = size / 2;
  const describe = (i: number) => `${shown[i].label}: ${formatCount(shown[i].count)}, ${share(shown[i].count, total)}`;
  const cursor = useMarkCursor(shown.length, describe);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const slices = layoutSlices(shown, total);
  const active = cursor.active;
  const mid = active === null ? 0 : (slices[active].a0 + slices[active].a1) / 2;

  return (
    <div className="relative flex flex-wrap items-center gap-x-8 gap-y-4">
      <svg
        width={size}
        height={size}
        role="img"
        aria-label={label}
        className="block shrink-0"
        {...cursor.focusProps}
        onPointerLeave={() => {
          cursor.setActive(null);
          setHover(null);
        }}
      >
        {slices.map(({ part, a0, a1 }, i) => (
          <path
            key={i}
            d={donutSlice(c, c, outer, inner, a0, a1)}
            onPointerEnter={() => {
              cursor.setActive(i);
              setHover({ x: c + outer * 0.8 * Math.sin((a0 + a1) / 2), y: c - outer * 0.8 * Math.cos((a0 + a1) / 2) });
            }}
            className={`${partStyle(part, parts.indexOf(part)).fill} stroke-surface transition-opacity duration-150 ${active !== null && active !== i ? "opacity-60" : ""}`}
            strokeWidth={shown.length > 1 ? 2 : 0}
          />
        ))}
        <text x={c} y={c} textAnchor="middle" dy="-0.1em" className="fill-ink font-display text-2xl font-bold" aria-hidden="true">
          {formatCount(total)}
        </text>
        <text x={c} y={c} dy="1.4em" textAnchor="middle" className="fill-muted text-xs" aria-hidden="true">
          {unitWord(total)}
        </text>
      </svg>
      <div className="min-w-0 flex-1 basis-48">
        <Legend parts={parts} total={total} withNumbers />
      </div>
      {active !== null && (
        <Tooltip
          x={hover?.x ?? c + outer * 0.8 * Math.sin(mid)}
          y={hover?.y ?? c - outer * 0.8 * Math.cos(mid)}
          width={width}
          value={`${formatCount(shown[active].count)} · ${share(shown[active].count, total)}`}
          label={shown[active].label}
        />
      )}
      {cursor.extras}
    </div>
  );
}
