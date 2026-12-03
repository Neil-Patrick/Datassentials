"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { copy } from "@/content/copy";
import { buttonSecondary } from "../ui";

const t = copy.charts;

/** The same numbers as the chart, as rows of text. The first cell of each row is its header. */
export interface ChartTable {
  head: string[];
  rows: string[][];
}

interface ChartFrameProps {
  title: string;
  /** What the chart leaves out or samples, in plain sentences. */
  notes: string[];
  table: ChartTable;
  /** Draws the chart at the measured width (px). */
  children: (width: number) => ReactNode;
  /** Charts that already are a table (the pivot) have no table toggle. */
  noToggle?: boolean;
  /** Extra buttons beside the toggle (Remove, for charts the user made). */
  actions?: ReactNode;
}

/**
 * Every chart's frame: a <figure> with the title as its caption, a "Show as
 * table" toggle (the table holds every number the chart draws), and notes
 * on what was left out. The chart gets the frame's measured width, so it
 * draws crisp at any size without scaling its text.
 */
export function ChartFrame({ title, notes, table, children, noToggle, actions }: ChartFrameProps) {
  const [asTable, setAsTable] = useState(false);
  const [ref, width] = useWidth<HTMLDivElement>();
  const showTable = !noToggle && asTable;

  return (
    <figure className="flex h-full min-w-0 flex-col gap-3 rounded-card bg-surface-a p-4 transition-[translate,box-shadow] duration-200 ease-settle hover:shadow-panel motion-safe:hover:-translate-y-0.5 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <figcaption className="min-w-0 pt-2 font-semibold break-words">{title}</figcaption>
        {(!noToggle || actions) && (
          <div className="flex flex-wrap gap-2">
            {!noToggle && (
              <button type="button" onClick={() => setAsTable((v) => !v)} className={`${buttonSecondary} text-sm`}>
                {asTable ? t.showChart : t.showTable}
              </button>
            )}
            {actions}
          </div>
        )}
      </div>
      <div ref={ref} className="relative min-w-0">
        {showTable ? <DataTable title={title} table={table} /> : width > 0 && children(width)}
      </div>
      {notes.length > 0 && (
        <ul className="flex flex-col gap-0.5 text-sm text-muted">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </figure>
  );
}

/** A real table for the chart's numbers, scrolling sideways inside its own region if wide. */
export function DataTable({ title, table, cellClass }: { title: string; table: ChartTable; cellClass?: (r: number, c: number) => string }) {
  return (
    <div
      role="region"
      aria-label={t.tableLabel(title)}
      tabIndex={0}
      className="max-h-96 max-w-full overflow-auto rounded-control border border-line bg-surface"
    >
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {table.head.map((h, i) => (
              <th
                key={i}
                scope="col"
                className={`sticky top-0 z-10 border-b border-line bg-surface-a p-2 text-xs font-bold tracking-rule whitespace-nowrap text-muted uppercase ${i === 0 ? "left-0 z-20 text-left" : "text-right"}`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r} className="border-b border-line last:border-b-0">
              {row.map((cell, c) =>
                c === 0 ? (
                  <th key={c} scope="row" className="sticky left-0 bg-surface p-2 text-left font-semibold break-words">
                    {cell}
                  </th>
                ) : (
                  <td key={c} className={`p-2 text-right whitespace-nowrap ${cellClass?.(r, c) ?? ""}`}>
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Width of an element, kept current with a ResizeObserver (0 before the first measure). */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * Which mark is active, for the hover and keyboard layer. The pointer sets
 * it silently; arrow keys move it and announce the mark through a polite
 * live region, so keyboard and screen reader users get the tooltip's
 * details too. Escape or leaving the chart clears it.
 */
export function useMarkCursor(count: number, describe: (index: number) => string) {
  const [active, setActive] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const hintId = useId();

  function onKeyDown(event: KeyboardEvent) {
    if (count === 0) return;
    const current = active ?? -1;
    let next: number;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        next = Math.min(count - 1, current + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        next = current < 0 ? 0 : Math.max(0, current - 1);
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = count - 1;
        break;
      case "Escape":
        setActive(null);
        return;
      default:
        return;
    }
    event.preventDefault();
    setActive(next);
    setAnnouncement(describe(next));
  }

  return {
    active,
    setActive,
    /** Spread on the chart's focusable root (the <svg> or a wrapping div). */
    focusProps: {
      tabIndex: 0,
      onKeyDown,
      onBlur: () => setActive(null),
      onPointerLeave: () => setActive(null),
      "aria-describedby": hintId,
    },
    extras: (
      <>
        <p id={hintId} className="sr-only">
          {t.keyboardHint}
        </p>
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </>
    ),
  };
}

/**
 * Hover and focus readout: the value first and strong, the label after it.
 * Placed above (x, y) in the chart's own coordinates, kept inside the frame.
 * Decorative for assistive tech: the live region and the table carry it.
 */
export function Tooltip({ x, y, width, value, label }: { x: number; y: number; width: number; value: string; label: string }) {
  const left = Math.max(0, Math.min(width - 180, x - 90));
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-20 w-45 rounded-control border border-line bg-surface px-3 py-2 text-sm shadow-panel"
      style={{ left, top: Math.max(0, y - 64) }}
    >
      <p className="font-bold text-ink">{value}</p>
      <p className="break-words text-muted">{label}</p>
    </div>
  );
}
