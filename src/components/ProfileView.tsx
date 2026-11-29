import { copy } from "@/content/copy";
import { formatBytes, formatCount, formatNumber, formatPercent } from "@/lib/format";
import type { ColumnProfile, DatasetProfile, ValueKind } from "@/lib/types";

const t = copy.profile;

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
      <h2 id="summary-heading" className="text-lg font-semibold">
        {t.summaryHeading}
      </h2>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {items.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-medium">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Issues({ profile }: { profile: DatasetProfile }) {
  return (
    <section aria-labelledby="issues-heading">
      <h2 id="issues-heading" className="text-lg font-semibold">
        {t.issuesHeading}
      </h2>
      <ul className="mt-2 list-disc pl-6">
        {profile.issues.map((issue) => (
          <li key={issue.code}>
            {issue.message}
            {issue.sampleRows && issue.sampleRows.length > 0 && (
              <span className="block text-sm">{t.issueRows(issue.sampleRows)}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ColumnTable({ columns }: { columns: ColumnProfile[] }) {
  const h = t.headers;
  return (
    <section aria-labelledby="columns-heading">
      <h2 id="columns-heading" className="text-lg font-semibold">
        {t.columnsHeading}
      </h2>
      {/* Keyboard users can focus the region to scroll it horizontally. */}
      <div
        role="region"
        aria-label={t.tableScrollLabel}
        tabIndex={0}
        className="mt-2 max-w-full overflow-x-auto rounded-md border border-foreground/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">{t.tableCaption}</caption>
          <thead>
            <tr className="border-b border-foreground/30">
              <th scope="col" className="sticky left-0 z-10 bg-background p-2">
                {h.column}
              </th>
              <th scope="col" className="p-2">{h.type}</th>
              <th scope="col" className="p-2">{h.missing}</th>
              <th scope="col" className="p-2">{h.unique}</th>
              <th scope="col" className="p-2">{h.examples}</th>
              <th scope="col" className="p-2">{h.details}</th>
              <th scope="col" className="p-2">{h.nonMatching}</th>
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
    <tr className="border-b border-foreground/15 align-top">
      <th scope="row" className="sticky left-0 z-10 max-w-48 bg-background p-2 font-medium break-words">
        {column.name}
        {renamed && (
          <span className="block text-xs font-normal">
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
        <li key={i} className="font-mono text-xs break-words whitespace-pre-wrap">
          {value}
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
        <p className="font-medium">{s.top}</p>
        <ol className="flex max-w-xs flex-col gap-1">
          {column.topValues.map(({ value, count }, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span className="font-mono text-xs break-words whitespace-pre-wrap">{value}</span>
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
          <dt className="whitespace-nowrap">{label}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
