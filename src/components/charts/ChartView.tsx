"use client";

import type { ReactNode } from "react";
import { copy } from "@/content/copy";
import type { ChartForm, ChartResult, Coverage } from "@/lib/charts";
import { formatCount, formatNumber, formatShort } from "@/lib/format";
import { Histogram, LineChart, ScatterPlot } from "./AxisCharts";
import { ChartFrame, DataTable, type ChartTable } from "./ChartFrame";
import { BarChart, PartsBar, PieChart, type Part } from "./PartCharts";
import { share } from "./scale";

const t = copy.charts;

/**
 * One chart, drawn from a chart-engine result in the chosen form. Builds
 * the title, the notes on what was left out, and the table twin; the
 * chart components only draw.
 */
export function ChartView({ form, result, actions }: { form: ChartForm; result: ChartResult; actions?: ReactNode }) {
  const { title, notes, table } = describe(form, result);
  const empty = result.coverage.used === 0;

  return (
    <ChartFrame title={title} notes={notes} table={table} noToggle={result.kind === "crosstab"} actions={actions}>
      {(width) => (empty ? <p className="text-muted">{t.empty}</p> : <Chart form={form} result={result} width={width} title={title} />)}
    </ChartFrame>
  );
}

/** The title ChartView gives this result, e.g. for a Remove button's name. */
export function chartTitle(form: ChartForm, result: ChartResult): string {
  return describe(form, result).title;
}

function Chart({ form, result, width, title }: { form: ChartForm; result: ChartResult; width: number; title: string }) {
  switch (result.kind) {
    case "histogram":
      return (
        <Histogram
          width={width}
          bins={result.bins}
          formatCount={t.rows}
          formatRange={(a, b) => (a === b ? formatShort(a) : `${formatShort(a)} to ${formatShort(b)}`)}
          label={title}
        />
      );
    case "categories": {
      const parts = toParts(result);
      if (form === "pie") return <PieChart width={width} parts={parts} formatCount={formatCount} unitWord={t.rowsWord} label={title} />;
      if (form === "parts") return <PartsBar width={width} parts={parts} formatCount={formatCount} label={title} />;
      return (
        <BarChart
          items={parts.map((p) => ({ label: p.label, value: p.count, other: p.other }))}
          formatValue={formatCount}
          noValue={t.noValue}
          label={title}
        />
      );
    }
    case "groups":
      return (
        <BarChart
          items={result.items.map((i) => ({ label: i.label, value: i.value }))}
          formatValue={result.aggregate === "count" ? formatCount : formatShort}
          noValue={t.noValue}
          label={title}
        />
      );
    case "timeSeries":
      return (
        <LineChart
          width={width}
          points={result.points.map((p) => ({ label: p.period, value: p.value }))}
          wash={result.aggregate !== "mean"}
          formatValue={result.aggregate === "count" ? formatCount : formatShort}
          noValue={t.noValue}
          label={title}
        />
      );
    case "scatter":
      return <ScatterPlot width={width} points={result.points} xName={result.x} yName={result.y} formatValue={formatShort} label={title} />;
    case "crosstab":
      return <PivotTable result={result} title={title} />;
  }
}

/** Categories as parts, with the combined "Other" last. */
function toParts(result: Extract<ChartResult, { kind: "categories" }>): Part[] {
  const parts: Part[] = result.items.map((i) => ({ label: i.label, count: i.count }));
  if (result.other) parts.push({ label: t.otherLabel, count: result.other.count, other: true });
  return parts;
}

/** The pivot is already a table: counts shaded light to dark, every number printed. */
function PivotTable({ result, title }: { result: Extract<ChartResult, { kind: "crosstab" }>; title: string }) {
  const max = Math.max(0, ...result.counts.flat());
  const step = (n: number) => (n === 0 || max === 0 ? 0 : Math.min(5, Math.ceil((n / max) * 5)));
  const SHADE = ["", "bg-seq-1 text-ink", "bg-seq-2 text-ink", "bg-seq-3 text-ink", "bg-seq-4 text-surface", "bg-seq-5 text-surface"];
  return (
    <DataTable
      title={title}
      table={pivotTable(result)}
      cellClass={(r, c) => `font-semibold ${SHADE[step(result.counts[r][c - 1])]}`}
    />
  );
}

function pivotTable(result: Extract<ChartResult, { kind: "crosstab" }>): ChartTable {
  return {
    head: [`${result.rows} \\ ${result.columns}`, ...result.columnLabels],
    rows: result.rowLabels.map((label, r) => [label, ...result.counts[r].map(formatCount)]),
  };
}

// ---------------------------------------------------------------------------
// Titles, notes, tables
// ---------------------------------------------------------------------------

function coverageNotes(c: Coverage): string[] {
  const notes = [t.based(c.used)];
  if (c.missing > 0) notes.push(t.missing(c.missing));
  if (c.skipped > 0) notes.push(t.skipped(c.skipped));
  return notes;
}

function describe(form: ChartForm, r: ChartResult): { title: string; notes: string[]; table: ChartTable } {
  const h = t.head;
  const notes = coverageNotes(r.coverage);
  switch (r.kind) {
    case "histogram":
      return {
        title: t.titles.histogram(r.column),
        notes,
        table: {
          head: [h.from, h.to, h.rows],
          rows: r.bins.map((b, i) => [
            formatNumber(b.start),
            i === r.bins.length - 1 ? `${formatNumber(b.end)} (${h.included})` : formatNumber(b.end),
            formatCount(b.count),
          ]),
        },
      };
    case "categories": {
      const total = r.coverage.used;
      const parts = toParts(r);
      if (r.other) notes.push(t.other(r.other.categories, r.other.count));
      return {
        title: form === "bar" ? t.titles.bar(r.column) : t.titles.parts(r.column),
        notes,
        table: {
          head: [h.value, h.rows, h.share],
          rows: parts.map((p) => [p.label, formatCount(p.count), share(p.count, total)]),
        },
      };
    }
    case "groups":
      if (r.omittedGroups > 0) notes.push(t.omittedGroups(r.omittedGroups));
      return {
        title: t.titles.groups(r.aggregate, r.group, r.value),
        notes,
        table: {
          head: [r.group, t.aggregates[r.aggregate], h.rows],
          rows: r.items.map((i) => [
            i.label,
            i.value === null ? t.noValue : r.aggregate === "count" ? formatCount(i.value) : formatNumber(i.value),
            formatCount(i.rows),
          ]),
        },
      };
    case "timeSeries":
      return {
        title: t.titles.timeSeries(r.aggregate, r.date, t.units[r.unit], r.value),
        notes,
        table: {
          head: [h.period, t.aggregates[r.aggregate], h.rows],
          rows: r.points.map((p) => [
            p.period,
            p.value === null ? t.noValue : r.aggregate === "count" ? formatCount(p.value) : formatNumber(p.value),
            formatCount(p.rows),
          ]),
        },
      };
    case "scatter":
      if (r.sampled) notes.unshift(t.sample(r.points.length, r.coverage.used));
      return {
        title: t.titles.scatter(r.x, r.y),
        notes,
        table: { head: [r.x, r.y], rows: r.points.map(([x, y]) => [formatNumber(x), formatNumber(y)]) },
      };
    case "crosstab":
      if (r.omittedRows > 0) notes.push(t.omittedRows(r.omittedRows));
      return { title: t.titles.crosstab(r.rows, r.columns), notes, table: pivotTable(r) };
  }
}
