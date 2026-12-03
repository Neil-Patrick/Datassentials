"use client";

import type { PointerEvent } from "react";
import { Tooltip, useMarkCursor } from "./ChartFrame";
import { columnPath, estimateTextWidth, formatTick, linear, nearestIndex, niceTicks } from "./scale";

/*
 * Charts on x/y axes, drawn in SVG at the frame's measured width:
 * histogram, line and scatter. One series each, in chart blue. Gridlines are
 * hairlines in the line colour; axis text is muted; nothing uses the data
 * colour for text. The plot is focusable: arrow keys step through the
 * marks (see useMarkCursor) and the tooltip follows hover and focus.
 */

const M = { top: 12, right: 16, bottom: 28, left: 48 };
const AXIS_TEXT = "fill-muted text-xs";

function plotHeight(width: number, ratio: number, min: number, max: number) {
  return Math.round(Math.max(min, Math.min(max, width * ratio)));
}

function YAxis({ ticks, y, x0, x1 }: { ticks: number[]; y: (v: number) => number; x0: number; x1: number }) {
  const axisMax = Math.max(...ticks.map(Math.abs));
  return (
    <g aria-hidden="true">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x0} x2={x1} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth={1} />
          <text x={x0 - 8} y={y(t)} dy="0.32em" textAnchor="end" className={AXIS_TEXT}>
            {formatTick(t, axisMax)}
          </text>
        </g>
      ))}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Histogram
// ---------------------------------------------------------------------------

export interface HistogramProps {
  width: number;
  bins: { start: number; end: number; count: number }[];
  /** "12 rows", for the tooltip value. */
  formatCount: (n: number) => string;
  /** "10 to 20", for the tooltip label and announcements. */
  formatRange: (start: number, end: number) => string;
  label: string;
}

export function Histogram({ width, bins, formatCount, formatRange, label }: HistogramProps) {
  const height = plotHeight(width, 0.5, 200, 300);
  const maxCount = Math.max(...bins.map((b) => b.count));
  const yTicks = niceTicks(0, maxCount, 4);
  const lo = bins[0].start;
  const hi = bins[bins.length - 1].end;
  const single = lo === hi;
  const x = linear(single ? lo - 0.5 : lo, single ? hi + 0.5 : hi, M.left, width - M.right);
  const y = linear(0, yTicks[yTicks.length - 1], height - M.bottom, M.top);
  const cursor = useMarkCursor(bins.length, (i) => `${formatRange(bins[i].start, bins[i].end)}: ${formatCount(bins[i].count)}`);

  // Edge labels, thinned to one every ~56px.
  const edges = single ? [lo] : [...bins.map((b) => b.start), hi];
  const every = Math.max(1, Math.ceil(edges.length / Math.max(2, Math.floor((width - M.left - M.right) / 56))));
  const edgeMax = Math.max(Math.abs(lo), Math.abs(hi));
  const active = cursor.active;

  return (
    <div className="relative">
      <svg width={width} height={height} role="img" aria-label={label} className="block overflow-visible" {...cursor.focusProps}>
        <YAxis ticks={yTicks} y={y} x0={M.left} x1={width - M.right} />
        {bins.map((b, i) => {
          const x0 = single ? x(lo) - 12 : x(b.start) + 1;
          const w = single ? 24 : Math.max(1, x(b.end) - x(b.start) - 2);
          const top = y(b.count);
          return (
            <g key={i}>
              <path
                d={columnPath(x0, top, w, y(0) - top)}
                className={`fill-data-1 transition-opacity duration-150 ${active !== null && active !== i ? "opacity-60" : ""}`}
              />
              {/* Hit area: the whole column slot, taller and wider than the mark. */}
              <rect
                x={single ? M.left : x(b.start)}
                y={M.top}
                width={single ? width - M.left - M.right : x(b.end) - x(b.start)}
                height={y(0) - M.top}
                fill="transparent"
                onPointerEnter={() => cursor.setActive(i)}
              />
            </g>
          );
        })}
        <line x1={M.left} x2={width - M.right} y1={y(0)} y2={y(0)} className="stroke-line-strong" strokeWidth={1} />
        <g aria-hidden="true">
          {edges.map((e, i) =>
            i % every === 0 || i === edges.length - 1 ? (
              <text key={i} x={single ? x(lo) : x(e)} y={height - M.bottom + 18} textAnchor="middle" className={AXIS_TEXT}>
                {formatTick(e, edgeMax)}
              </text>
            ) : null,
          )}
        </g>
      </svg>
      {active !== null && (
        <Tooltip
          x={single ? x(lo) : (x(bins[active].start) + x(bins[active].end)) / 2}
          y={y(bins[active].count)}
          width={width}
          value={formatCount(bins[active].count)}
          label={formatRange(bins[active].start, bins[active].end)}
        />
      )}
      {cursor.extras}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Line (one value per period)
// ---------------------------------------------------------------------------

export interface LineChartProps {
  width: number;
  points: { label: string; value: number | null }[];
  formatValue: (v: number) => string;
  noValue: string;
  label: string;
  /** A soft wash under the line, for counts and totals (they start at zero). */
  wash?: boolean;
}

export function LineChart({ width, points, formatValue, noValue, label, wash: washWanted }: LineChartProps) {
  const height = plotHeight(width, 0.45, 200, 300);
  const values = points.flatMap((p) => (p.value === null ? [] : [p.value]));
  const vMin = Math.min(0, ...values);
  const vMax = Math.max(0, ...values);
  const yTicks = niceTicks(vMin, vMax, 4);
  const y = linear(yTicks[0], yTicks[yTicks.length - 1], height - M.bottom, M.top);
  const x = linear(0, Math.max(1, points.length - 1), M.left + (points.length === 1 ? 0 : 0), width - M.right);
  const xs = points.map((_, i) => (points.length === 1 ? (M.left + width - M.right) / 2 : x(i)));
  const describe = (i: number) => `${points[i].label}: ${points[i].value === null ? noValue : formatValue(points[i].value!)}`;
  const cursor = useMarkCursor(points.length, describe);
  const active = cursor.active;

  // Path segments break where a period has no value (e.g. an average over no rows).
  const segments: string[] = [];
  let current = "";
  points.forEach((p, i) => {
    if (p.value === null) {
      if (current) segments.push(current);
      current = "";
      return;
    }
    current += `${current ? "L" : "M"}${xs[i].toFixed(1)},${y(p.value).toFixed(1)}`;
  });
  if (current) segments.push(current);
  // A soft wash under counts and totals that start at zero.
  const wash = washWanted && vMin === 0 && segments.length === 1 && values.length === points.length && points.length > 1;
  const lastIndex = points.map((p) => p.value !== null).lastIndexOf(true);

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    cursor.setActive(nearestIndex(xs, event.clientX - box.left));
  }

  // First, middle and last period. The middle one is dropped when it would
  // touch an edge label (narrow charts, long period labels like dates).
  const mid = Math.floor((points.length - 1) / 2);
  const labelW = Math.max(0, ...points.map((p) => estimateTextWidth(p.label, 12)));
  const midFits = points.length > 2 && xs[mid] - xs[0] >= labelW * 1.5 + 12;
  const labelIndexes = points.length <= 2 ? points.map((_, i) => i) : midFits ? [0, mid, points.length - 1] : [0, points.length - 1];

  return (
    <div className="relative">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={label}
        className="block overflow-visible"
        onPointerMove={onPointerMove}
        {...cursor.focusProps}
      >
        <YAxis ticks={yTicks} y={y} x0={M.left} x1={width - M.right} />
        {wash && (
          <path
            d={`${segments[0]}L${xs[xs.length - 1].toFixed(1)},${y(0)}L${xs[0].toFixed(1)},${y(0)}Z`}
            className="fill-data-1 opacity-10"
          />
        )}
        {segments.map((d, i) => (
          <path key={i} d={d} fill="none" className="stroke-data-1" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {/* Lone points (a value between two gaps) still show as a dot. */}
        {points.map((p, i) =>
          p.value !== null && (points[i - 1]?.value ?? null) === null && (points[i + 1]?.value ?? null) === null ? (
            <circle key={i} cx={xs[i]} cy={y(p.value)} r={3} className="fill-data-1" />
          ) : null,
        )}
        {lastIndex >= 0 && (
          <circle cx={xs[lastIndex]} cy={y(points[lastIndex].value!)} r={4} className="fill-data-1 stroke-surface" strokeWidth={2} />
        )}
        <g aria-hidden="true">
          {labelIndexes.map((i, k) => (
            <text
              key={i}
              x={xs[i]}
              y={height - M.bottom + 18}
              textAnchor={k === 0 && labelIndexes.length > 1 ? "start" : k === labelIndexes.length - 1 && labelIndexes.length > 1 ? "end" : "middle"}
              className={AXIS_TEXT}
            >
              {points[i].label}
            </text>
          ))}
        </g>
        {active !== null && (
          <g aria-hidden="true">
            <line x1={xs[active]} x2={xs[active]} y1={M.top} y2={height - M.bottom} className="stroke-line-strong" strokeWidth={1} />
            {points[active].value !== null && (
              <circle cx={xs[active]} cy={y(points[active].value!)} r={4} className="fill-data-1 stroke-surface" strokeWidth={2} />
            )}
          </g>
        )}
        <rect x={M.left} y={M.top} width={Math.max(0, width - M.left - M.right)} height={height - M.top - M.bottom} fill="transparent" />
      </svg>
      {active !== null && (
        <Tooltip
          x={xs[active]}
          y={points[active].value === null ? M.top + 40 : y(points[active].value!)}
          width={width}
          value={points[active].value === null ? noValue : formatValue(points[active].value!)}
          label={points[active].label}
        />
      )}
      {cursor.extras}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Scatter
// ---------------------------------------------------------------------------

export interface ScatterPlotProps {
  width: number;
  points: [number, number][];
  xName: string;
  yName: string;
  formatValue: (v: number) => string;
  label: string;
}

const SCATTER_M = { ...M, top: 28, bottom: 44 };

export function ScatterPlot({ width, points, xName, yName, formatValue, label }: ScatterPlotProps) {
  const height = plotHeight(width, 0.6, 240, 360);
  const xsRaw = points.map((p) => p[0]);
  const ysRaw = points.map((p) => p[1]);
  const xTicks = niceTicks(Math.min(...xsRaw), Math.max(...xsRaw), Math.max(2, Math.floor(width / 110)));
  const yTicks = niceTicks(Math.min(...ysRaw), Math.max(...ysRaw), 4);
  const x = linear(xTicks[0], xTicks[xTicks.length - 1], SCATTER_M.left, width - SCATTER_M.right);
  const y = linear(yTicks[0], yTicks[yTicks.length - 1], height - SCATTER_M.bottom, SCATTER_M.top);
  // Keyboard order: left to right.
  const order = points.map((_, i) => i).sort((a, b) => points[a][0] - points[b][0] || points[a][1] - points[b][1]);
  const describe = (k: number) => {
    const [px, py] = points[order[k]];
    return `${xName} ${formatValue(px)}, ${yName} ${formatValue(py)}`;
  };
  const cursor = useMarkCursor(points.length, describe);
  const active = cursor.active === null ? null : order[cursor.active];
  const dense = points.length > 200;
  const xMax = Math.max(...xTicks.map(Math.abs));

  // Nearest point within 24px of the pointer, so small dots are easy to hit.
  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - box.left;
    const py = event.clientY - box.top;
    let best = -1;
    let bestD = 24 * 24;
    points.forEach(([a, b], i) => {
      const d = (x(a) - px) ** 2 + (y(b) - py) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    cursor.setActive(best < 0 ? null : order.indexOf(best));
  }

  return (
    <div className="relative">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={label}
        className="block overflow-visible"
        onPointerMove={onPointerMove}
        {...cursor.focusProps}
      >
        <YAxis ticks={yTicks} y={y} x0={SCATTER_M.left} x1={width - SCATTER_M.right} />
        <g aria-hidden="true">
          {xTicks.map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={SCATTER_M.top} y2={height - SCATTER_M.bottom} className="stroke-line" strokeWidth={1} />
              <text x={x(t)} y={height - SCATTER_M.bottom + 18} textAnchor="middle" className={AXIS_TEXT}>
                {formatTick(t, xMax)}
              </text>
            </g>
          ))}
          <text x={width - SCATTER_M.right} y={height - 4} textAnchor="end" className="fill-ink text-xs font-semibold">
            {xName} →
          </text>
          <text x={SCATTER_M.left - 40} y={14} className="fill-ink text-xs font-semibold">
            ↑ {yName}
          </text>
        </g>
        {points.map(([a, b], i) => (
          <circle
            key={i}
            cx={x(a)}
            cy={y(b)}
            r={4}
            className={`fill-data-1 ${dense ? "opacity-40" : "stroke-surface"}`}
            strokeWidth={dense ? 0 : 2}
          />
        ))}
        {active !== null && (
          <circle cx={x(points[active][0])} cy={y(points[active][1])} r={6} className="fill-data-1 stroke-surface" strokeWidth={2} />
        )}
      </svg>
      {active !== null && (
        <Tooltip
          x={x(points[active][0])}
          y={y(points[active][1])}
          width={width}
          value={`${yName}: ${formatValue(points[active][1])}`}
          label={`${xName}: ${formatValue(points[active][0])}`}
        />
      )}
      {cursor.extras}
    </div>
  );
}
