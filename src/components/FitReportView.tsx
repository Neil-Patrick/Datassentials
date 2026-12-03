import { useId } from "react";
import { copy } from "@/content/copy";
import { countByStatus, REQUIREMENT_LABELS, uncheckedRequirements } from "@/lib/evaluate";
import { requirementText } from "@/lib/needs";
import type { CheckStatus, FitReport, Verdict } from "@/lib/types";
import { sheetHeading } from "./ui";
import { VerdictMeter } from "./VerdictMeter";

const t = copy.report;

const VERDICT_STATUS: Record<Verdict, CheckStatus> = {
  fits: "pass",
  fits_with_warnings: "warn",
  does_not_fit: "fail",
};

export const STATUS_INK: Record<CheckStatus, string> = {
  pass: "text-pass",
  warn: "text-warn",
  fail: "text-fail",
};

/** Check table columns: Check, You need, Found, Result. */
const ROW_GRID = "sm:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.7fr)_6.5rem] sm:gap-4";

/**
 * Fit report: the verdict panel, then one row per check with what the user
 * asked for (spec ink, magenta) beside what the file contains (neutral). Status is always a word (Pass,
 * Warning, Fail; the verdict spelled out), never colour alone; screen readers hear "Fail: Minimum rows. You need: ...
 * Found: ..." per entry. The verdict is announced by the form's status
 * message, so this component has no live region of its own.
 */
export function FitReportView({ report, stale = false }: { report: FitReport; stale?: boolean }) {
  const id = useId();
  const counts = countByStatus(report.checks);
  const unchecked = uncheckedRequirements(report.requirements);
  const verdictStatus = VERDICT_STATUS[report.verdict];
  const c = t.columns;

  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-5">
      <h2 id={`${id}-heading`} className={sheetHeading}>
        {t.heading}
      </h2>

      {/* Not a live region: it would speak on every keystroke. Check fit announces the new result. */}
      {stale && (
        <p className="rounded-control border border-dashed border-warn p-3 font-semibold text-warn">{t.stale}</p>
      )}

      <div className="rounded-card bg-surface-b p-4 sm:p-5">
        <div className="min-w-0">
          <p className={`font-display text-display font-bold tracking-display uppercase ${STATUS_INK[verdictStatus]}`}>
            {t.verdicts[report.verdict]}
          </p>
          <p className="mt-2">{t.summary(counts)}</p>
          <VerdictMeter counts={counts} className="mt-3" />
          <p className="mt-2 font-semibold">{t.nextStep(report.verdict, counts)}</p>
        </div>
      </div>

      <div>
        <h3 className="font-semibold">{t.checksHeading}</h3>
        <div
          aria-hidden="true"
          className={`mt-2 hidden border-b border-line-strong pb-2 text-xs font-bold tracking-rule text-muted uppercase sm:grid ${ROW_GRID}`}
        >
          <span>{c.check}</span>
          <span>{c.need}</span>
          <span>{c.found}</span>
          <span>{c.result}</span>
        </div>
        <ul className="mt-2 border-t border-line-strong sm:mt-0 sm:border-t-0">
          {report.checks.map((check) => {
            const need = requirementText(check, report.requirements);
            return (
              <li key={check.id} className={`grid gap-1 border-b border-line py-3 ${ROW_GRID}`}>
                <p className="min-w-0 font-semibold break-words">
                  <span className="sr-only">{t.statuses[check.status]}: </span>
                  <CheckLabel label={check.label} column={check.column} />
                </p>
                <p className="min-w-0 break-words">
                  <span className="text-sm text-muted sm:sr-only">{c.need}: </span>
                  {need === null ? (
                    <span className="text-muted">{t.alwaysChecked}</span>
                  ) : (
                    <span className="font-semibold text-spec">{need}</span>
                  )}
                </p>
                <p className="min-w-0 break-words">
                  <span className="text-sm text-muted sm:sr-only">{c.found}: </span>
                  {check.reason}
                </p>
                <p aria-hidden="true" className={`order-first font-bold sm:order-none ${STATUS_INK[check.status]}`}>
                  {t.statuses[check.status]}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      {unchecked.length > 0 && (
        <div>
          <h3 className="font-semibold">{t.notCheckedHeading}</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {unchecked.map((key) => (
              <li key={key} className="rounded-full border border-dashed border-line-strong px-3 py-1 text-sm text-muted">
                {REQUIREMENT_LABELS[key]}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/**
 * A check's label, with the column name the user typed in spec ink, e.g.
 * "Required column: <City>". Labels that do not end with the column name
 * are shown unchanged.
 */
function CheckLabel({ label, column }: { label: string; column?: string }) {
  if (!column || !label.endsWith(column) || label.length === column.length) return <>{label}</>;
  return (
    <>
      {label.slice(0, label.length - column.length)}
      <span className="text-spec">{column}</span>
    </>
  );
}
