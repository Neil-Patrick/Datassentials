"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { copy } from "@/content/copy";
import { ChartQueryError } from "@/hooks/useAnalysisWorker";
import {
  BUILDER_TYPES,
  buildQuery,
  canAggregate,
  columnsByRole,
  fieldOptions,
  missingNeed,
  resolveDraft,
  type BuilderDraft,
} from "@/lib/chartBuilder";
import { suggestCharts, type Aggregate, type ChartForm, type ChartQuery, type ChartResult, type TimeUnit } from "@/lib/charts";
import type { DatasetProfile } from "@/lib/types";
import { ChartView, chartTitle } from "./charts/ChartView";
import { scrollBehavior } from "./ToolActions";
import { buttonSecondary, field, hint, ruling, sheetHeading } from "./ui";

const v = copy.visualize;

/** Suggested charts drawn at first, and added per "Show more". */
const SUGGESTION_STEP = 6;

type Query = (chart: ChartQuery) => Promise<ChartResult>;

interface BuiltChart {
  id: number;
  form: ChartForm;
  result: ChartResult;
  title: string;
}

/** What to tell the user about a failed query; null when there's nothing to say (the data was cleared). */
function errorMessage(error: unknown): string | null {
  if (error instanceof ChartQueryError) {
    if (error.code === "unavailable") return null;
    if (error.code === "crashed") return v.crashed;
    return v.failed(error.message);
  }
  return v.failed(String(error));
}

/**
 * The Visualize section: suggested charts, then a builder for more. Every
 * chart is computed in the analysis worker, which holds the data; only the
 * small results live here, in memory, and go when the section unmounts
 * (Clear or a new file).
 */
export function Visualize({ profile, query }: { profile: DatasetProfile; query: Query }) {
  const suggestions = useMemo(() => suggestCharts(profile), [profile]);
  const [shown, setShown] = useState(SUGGESTION_STEP);
  // The first card "Show more" revealed, which takes focus (the button may go).
  const [focusFrom, setFocusFrom] = useState<number | null>(null);
  const firstNewRef = useRef<HTMLLIElement>(null);
  const [built, setBuilt] = useState<BuiltChart[]>([]);
  const [addedId, setAddedId] = useState<number | null>(null);
  const addedRef = useRef<HTMLLIElement>(null);
  const nextId = useRef(0);
  const addRef = useRef<HTMLButtonElement>(null);
  const [announcement, setAnnouncement] = useState("");
  const left = suggestions.length - shown;

  useEffect(() => {
    if (focusFrom !== null) firstNewRef.current?.focus();
  }, [focusFrom]);

  useEffect(() => {
    if (addedId !== null) addedRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: "nearest" });
  }, [addedId]);

  function add(form: ChartForm, result: ChartResult) {
    const id = ++nextId.current;
    const title = chartTitle(form, result);
    setBuilt((list) => [{ id, form, result, title }, ...list]);
    setAddedId(id);
    setAnnouncement(v.added(title));
  }

  function remove(id: number) {
    setBuilt((list) => list.filter((c) => c.id !== id));
    setAnnouncement(v.removed);
    addRef.current?.focus();
  }

  return (
    <section aria-labelledby="visualize-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 id="visualize-heading" className={sheetHeading}>
          {v.heading}
        </h2>
        <p className="text-muted">{v.intro}</p>
      </div>
      <p role="status" className="sr-only">
        {announcement}
      </p>

      <section aria-labelledby="suggested-heading" className="flex flex-col gap-4">
        <h3 id="suggested-heading" className={ruling}>
          {v.suggestedHeading}
        </h3>
        {suggestions.length === 0 ? (
          <p className="text-muted">{v.noSuggestions}</p>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {suggestions.slice(0, shown).map((s, i) => (
              <li
                key={i}
                ref={i === focusFrom ? firstNewRef : undefined}
                tabIndex={i === focusFrom ? -1 : undefined}
                className="min-w-0"
              >
                <QueriedChart form={s.form} chartQuery={s.query} query={query} />
              </li>
            ))}
          </ul>
        )}
        {left > 0 && (
          <button
            type="button"
            className={`${buttonSecondary} self-start`}
            onClick={() => {
              setFocusFrom(shown);
              setShown((n) => n + SUGGESTION_STEP);
            }}
          >
            {v.showMore(left)}
          </button>
        )}
      </section>

      <Builder profile={profile} query={query} onAdd={add} addRef={addRef} />

      {built.length > 0 && (
        <section aria-labelledby="yours-heading" className="flex flex-col gap-4">
          <h3 id="yours-heading" className={ruling}>
            {v.yoursHeading}
          </h3>
          <ul className="grid gap-4 lg:grid-cols-2">
            {built.map((c) => (
              <li key={c.id} ref={c.id === addedId ? addedRef : undefined} className="min-w-0 scroll-mt-4">
                <ChartView
                  form={c.form}
                  result={c.result}
                  actions={
                    <button
                      type="button"
                      onClick={() => remove(c.id)}
                      aria-label={v.removeLabel(c.title)}
                      className={`${buttonSecondary} text-sm`}
                    >
                      {v.remove}
                    </button>
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}

/** A suggested chart: asks the worker for its data once, then draws it. */
function QueriedChart({ form, chartQuery, query }: { form: ChartForm; chartQuery: ChartQuery; query: Query }) {
  const [state, setState] = useState<
    { status: "loading" } | { status: "done"; result: ChartResult } | { status: "error"; message: string | null }
  >({ status: "loading" });

  useEffect(() => {
    let live = true;
    query(chartQuery).then(
      (result) => live && setState({ status: "done", result }),
      (error: unknown) => live && setState({ status: "error", message: errorMessage(error) }),
    );
    return () => {
      live = false;
    };
  }, [query, chartQuery]);

  if (state.status === "done") return <ChartView form={form} result={state.result} />;
  if (state.status === "error" && state.message === null) return null;
  return (
    <div
      aria-busy={state.status === "loading"}
      className="flex h-full min-h-48 items-center justify-center rounded-card border border-line bg-surface p-4 text-center text-muted"
    >
      {state.status === "loading" ? v.loading : state.message}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Builder
// ---------------------------------------------------------------------------

interface BuilderProps {
  profile: DatasetProfile;
  query: Query;
  onAdd: (form: ChartForm, result: ChartResult) => void;
  addRef: RefObject<HTMLButtonElement | null>;
}

/**
 * "Make a chart": chart type, then the columns that fit it, then what to
 * show. Types no column fits are greyed out with the reason. The chart is
 * added once its data is back, so a failure is reported here.
 */
function Builder({ profile, query, onAdd, addRef }: BuilderProps) {
  const id = useId();
  const cols = useMemo(() => columnsByRole(profile.columns), [profile]);
  const [raw, setRaw] = useState<BuilderDraft>(() => ({
    type: BUILDER_TYPES.find((t) => missingNeed(t, cols) === null) ?? "bar",
    first: "",
    second: "",
    aggregate: "count",
    value: "",
    unit: "auto",
  }));
  const [error, setError] = useState<string | null>(null);
  const [sameColumns, setSameColumns] = useState(false);
  const [busy, setBusy] = useState(false);

  const d = resolveDraft(raw, cols);
  const options = fieldOptions(d.type, cols);
  const unavailable = missingNeed(d.type, cols) !== null;
  const aggregates = canAggregate(d.type, cols);

  function set(patch: Partial<BuilderDraft>) {
    setRaw({ ...d, ...patch });
    setError(null);
    setSameColumns(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || unavailable) return;
    const built = buildQuery(d);
    if (!built.ok) {
      setSameColumns(true);
      setError(v.sameColumns);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onAdd(built.form, await query(built.query));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const f = v.fields;
  const firstLabel = { bar: f.group, parts: f.column, pie: f.column, histogram: f.column, line: f.date, scatter: f.x, pivot: f.rows }[d.type];
  const secondLabel = d.type === "scatter" ? f.y : f.columns;
  const errorId = `${id}-error`;

  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-4">
      <h3 id={`${id}-heading`} className={ruling}>
        {v.builderHeading}
      </h3>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field id={`${id}-type`} label={f.type}>
            <select
              id={`${id}-type`}
              className={field}
              value={d.type}
              onChange={(e) => set({ type: e.target.value as BuilderDraft["type"] })}
            >
              {BUILDER_TYPES.map((type) => {
                const need = missingNeed(type, cols);
                return (
                  <option key={type} value={type} disabled={need !== null}>
                    {need === null ? v.types[type] : v.typeUnavailable(v.types[type], v.needs[need])}
                  </option>
                );
              })}
            </select>
          </Field>

          {options.first.length > 0 && (
            <ColumnSelect id={`${id}-first`} label={firstLabel} value={d.first} options={options.first} onChange={(first) => set({ first })} />
          )}
          {options.second.length > 0 && (
            <ColumnSelect
              id={`${id}-second`}
              label={secondLabel}
              value={d.second}
              options={options.second}
              onChange={(second) => set({ second })}
              invalid={sameColumns}
              errorId={sameColumns ? errorId : undefined}
            />
          )}

          {d.type === "line" && (
            <Field id={`${id}-unit`} label={f.unit}>
              <select
                id={`${id}-unit`}
                className={field}
                value={d.unit}
                onChange={(e) => set({ unit: e.target.value as TimeUnit | "auto" })}
              >
                {(["auto", "day", "month", "year"] as const).map((u) => (
                  <option key={u} value={u}>
                    {v.units[u]}
                  </option>
                ))}
              </select>
            </Field>
          )}

          {aggregates && (
            <Field id={`${id}-show`} label={f.show}>
              <select
                id={`${id}-show`}
                className={field}
                value={d.aggregate}
                onChange={(e) => set({ aggregate: e.target.value as Aggregate })}
              >
                {(["count", "sum", "mean"] as const).map((a) => (
                  <option key={a} value={a}>
                    {v.shows[a]}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {aggregates && d.aggregate !== "count" && (
            <ColumnSelect id={`${id}-value`} label={f.value} value={d.value} options={cols.number} onChange={(value) => set({ value })} />
          )}
        </div>

        <p className={hint}>{v.fitHint}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button ref={addRef} type="submit" disabled={unavailable} aria-disabled={busy} className={buttonSecondary}>
            {v.add}
          </button>
          <p role="status" id={errorId} className={error ? "font-semibold text-fail" : "text-muted"}>
            {busy ? v.loading : error}
          </p>
        </div>
      </form>
    </section>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {children}
    </div>
  );
}

function ColumnSelect({
  id,
  label,
  value,
  options,
  onChange,
  invalid,
  errorId,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  invalid?: boolean;
  errorId?: string;
}) {
  return (
    <Field id={id} label={label}>
      <select
        id={id}
        className={field}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby={errorId}
      >
        {options.map((name, i) => (
          <option key={i} value={name}>
            {name}
          </option>
        ))}
      </select>
    </Field>
  );
}
