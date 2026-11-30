"use client";

import { useEffect, useId, useRef, useState } from "react";
import { copy } from "@/content/copy";
import { formatBytes, formatCount, formatNumber, formatPercent } from "@/lib/format";
import type { ColumnProfile, DatasetProfile, ValueKind } from "@/lib/types";
import { hint, sheetHeading } from "./ui";

const t = copy.profile;

/** Column heads: small tracked caps, like printed level-book rulings. */
const headCell = "p-2 text-xs font-bold tracking-rule whitespace-nowrap text-muted uppercase";

/** A dataset value: monospace on a light code ground, so it reads as data from the file. */
const valueChip = "rounded-sm bg-code px-1 font-mono text-xs break-words whitespace-pre-wrap";

/**
 * Dataset profile: summary, file structure notes, and a per-column table.
 * All dataset values are rendered as React text children, never as HTML.
 */
export function ProfileView({ profile }: { profile: DatasetProfile }) {
  return (
    <div className="flex flex-col gap-8">
      <Summary profile={profile} />
      {profile.issues.length > 0 && <Issues profile={profile} />}
      <ColumnTable columns={profile.columns} />
    </div>
  );
}

function Summary({ profile }: { profile: DatasetProfile }) {
  const { source } = profile;
  const items: [string, string][] = [
    [t.file, source.fileName],
    [t.format, t.formatLabels[source.format]],
    [t.size, formatBytes(source.sizeBytes)],
    ...(source.delimiter !== null
      ? [[t.delimiter, t.delimiterLabels[source.delimiter] ?? source.delimiter] as [string, string]]
      : []),
    [t.rows, formatCount(profile.rowCount)],
    [t.columns, formatCount(profile.columnCount)],
    [t.duplicateRows, formatCount(profile.duplicateRowCount)],
    [t.missingCells, `${formatCount(profile.missingCellCount)} (${formatPercent(profile.missingPct)})`],
  ];

  return (
    <section aria-labelledby="summary-heading">
      <h2 id="summary-heading" className={sheetHeading}>
        {t.summaryHeading}
      </h2>
      <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-sheet border border-rule bg-rule sm:grid-cols-4">
        {items.map(([label, value]) => (
          <div key={label} className="min-w-0 bg-surface px-3 py-2">
            <dt className="text-xs font-bold tracking-rule text-muted uppercase">{label}</dt>
            <dd className="mt-0.5 min-w-0 font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Issues({ profile }: { profile: DatasetProfile }) {
  return (
    <section aria-labelledby="issues-heading">
      <h2 id="issues-heading" className={sheetHeading}>
        {t.issuesHeading}
      </h2>
      <ul className="mt-2 list-disc pl-6">
        {profile.issues.map((issue) => (
          <li key={issue.code}>
            {issue.message}
            {issue.sampleRows && issue.sampleRows.length > 0 && (
              <span className="block text-sm text-muted">{t.issueRows(issue.sampleRows)}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** True while the element's content is wider than the element itself. */
function useOverflowsX<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setOverflows(el.scrollWidth > el.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, overflows] as const;
}

function ColumnTable({ columns }: { columns: ColumnProfile[] }) {
  const h = t.headers;
  const hintId = useId();
  const [scrollRef, overflows] = useOverflowsX<HTMLDivElement>();
  return (
    <section aria-labelledby="columns-heading">
      <h2 id="columns-heading" className={sheetHeading}>
        {t.columnsHeading}
      </h2>
      {/* Visible cue: on narrow screens the clipped columns are otherwise easy to miss. */}
      {overflows && (
        <p id={hintId} className={`mt-1 ${hint}`}>
          {t.scrollHint}
        </p>
      )}
      {/* Keyboard users can focus the region to scroll it horizontally. */}
      <div
        ref={scrollRef}
        role="region"
        aria-label={t.tableScrollLabel}
        aria-describedby={overflows ? hintId : undefined}
        tabIndex={0}
        className="mt-3 max-w-full overflow-x-auto rounded-sheet border border-rule"
      >
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">{t.tableCaption}</caption>
          <thead>
            <tr className="border-b-[3px] border-double border-ink">
              <th scope="col" className={`sticky left-0 z-10 bg-surface ${headCell}`}>
                {h.column}
              </th>
              <th scope="col" className={headCell}>{h.type}</th>
              <th scope="col" className={headCell}>{h.missing}</th>
              <th scope="col" className={headCell}>{h.unique}</th>
              <th scope="col" className={headCell}>{h.examples}</th>
              <th scope="col" className={headCell}>{h.details}</th>
              <th scope="col" className={headCell}>{h.nonMatching}</th>
            </tr>
          </thead>
          <tbody>
            {columns.map((column) => (
              <ColumnRow key={column.index} column={column} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ColumnRow({ column }: { column: ColumnProfile }) {
  const renamed = column.originalName !== column.name;
  return (
    <tr className="border-b border-rule align-top last:border-b-0">
      <th scope="row" className="sticky left-0 z-10 max-w-48 bg-surface p-2 font-semibold break-words">
        <span className="font-mono text-sm">{column.name}</span>
        {renamed && (
          <span className="block text-xs font-normal text-muted">
            {column.originalName.trim() === "" ? t.blankHeader : t.originalHeader(column.originalName)}
          </span>
        )}
      </th>
      <td className="p-2 whitespace-nowrap">{t.typeLabels[column.type]}</td>
      <td className="p-2 whitespace-nowrap">
        {formatCount(column.missingCount)} ({formatPercent(column.missingPct)})
      </td>
      <td className="p-2">{formatCount(column.uniqueCount)}</td>
      <td className="p-2">
        <ValueList values={column.examples} />
      </td>
      <td className="p-2">
        <Details column={column} />
      </td>
      <td className="p-2">
        <ValueList values={column.nonConformingExamples} />
      </td>
    </tr>
  );
}

function ValueList({ values }: { values: string[] }) {
  if (values.length === 0) return <span>{t.none}</span>;
  return (
    <ul className="flex min-w-32 max-w-xs flex-col gap-1">
      {values.map((value, i) => (
        <li key={i}>
          <span className={valueChip}>{value}</span>
        </li>
      ))}
    </ul>
  );
}

function Details({ column }: { column: ColumnProfile }) {
  const s = t.stats;
  let rows: [string, string][] = [];

  if (column.stats?.kind === "numeric") {
    const n = column.stats;
    rows = [
      [s.min, formatNumber(n.min)],
      [s.max, formatNumber(n.max)],
      [s.mean, formatNumber(n.mean)],
      [s.median, formatNumber(n.median)],
      [s.std, n.std === null ? t.notAvailable : formatNumber(n.std)],
    ];
  } else if (column.stats?.kind === "date") {
    rows = [
      [s.earliest, column.stats.min],
      [s.latest, column.stats.max],
    ];
  } else if (column.topValues) {
    return (
      <div className="min-w-40">
        <p className="text-xs font-bold tracking-rule text-muted uppercase">{s.top}</p>
        <ol className="flex max-w-xs flex-col gap-1">
          {column.topValues.map(({ value, count }, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span className={valueChip}>{value}</span>
              <span className="whitespace-nowrap">{formatCount(count)}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  } else if (column.type === "mixed") {
    const kinds = (Object.entries(column.kindCounts) as [ValueKind, number][]).filter(([, n]) => n > 0);
    rows = [[s.kinds, kinds.map(([kind, n]) => `${formatCount(n)} ${t.kindLabels[kind]}`).join(", ")]];
  }

  if (rows.length === 0) return <span>{t.notAvailable}</span>;
  return (
    <dl className="grid min-w-40 grid-cols-[auto_1fr] gap-x-3">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="whitespace-nowrap text-muted">{label}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
