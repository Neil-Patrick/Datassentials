import { useId } from "react";
import { copy } from "@/content/copy";
import { countByStatus, REQUIREMENT_LABELS, uncheckedRequirements } from "@/lib/evaluate";
import type { CheckStatus, FitReport, Verdict } from "@/lib/types";

const t = copy.report;

const VERDICT_STATUS: Record<Verdict, CheckStatus> = {
  fits: "pass",
  fits_with_warnings: "warn",
  does_not_fit: "fail",
};

/**
 * Fit report: verdict, one entry per check, and the requirements that were
 * not checked. Status is always shown as a shape plus a word, never colour
 * alone. The verdict is announced by the form's status message, so this
 * component has no live region of its own.
 */
export function FitReportView({ report }: { report: FitReport }) {
  const id = useId();
  const counts = countByStatus(report.checks);
  const unchecked = uncheckedRequirements(report.requirements);

  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-4">
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        {t.heading}
      </h2>

      <div className="flex items-start gap-3 rounded-md border-2 border-foreground p-4">
        <StatusIcon status={VERDICT_STATUS[report.verdict]} className="mt-0.5 size-7 shrink-0" />
        <div>
          <p className="text-xl font-semibold">{t.verdicts[report.verdict]}</p>
          <p>{t.summary(counts)}</p>
        </div>
      </div>

      <div>
        <h3 className="font-semibold">{t.checksHeading}</h3>
        <ul className="mt-2 flex flex-col gap-3">
          {report.checks.map((check) => (
            <li key={check.id} className="flex items-start gap-3">
              <StatusIcon status={check.status} className="mt-0.5 size-5 shrink-0" />
              <div className="min-w-0 break-words">
                <p>
                  <span className="font-semibold">{t.statuses[check.status]}:</span> {check.label}
                </p>
                <p className="text-sm">{check.reason}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {unchecked.length > 0 && (
        <div>
          <h3 className="font-semibold">{t.notCheckedHeading}</h3>
          <ul className="mt-2 list-disc pl-6">
            {unchecked.map((key) => (
              <li key={key}>{REQUIREMENT_LABELS[key]}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Decorative status shape; the status word next to it carries the meaning. */
function StatusIcon({ status, className }: { status: CheckStatus; className?: string }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
    className,
  };
  if (status === "pass") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="10" />
        <path d="m7.5 12.5 3 3 6-7" />
      </svg>
    );
  }
  if (status === "warn") {
    return (
      <svg {...common}>
        <path d="M12 3 2 21h20L12 3Z" />
        <path d="M12 10v5" />
        <path d="M12 18h.01" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="10" />
      <path d="m8.5 8.5 7 7" />
      <path d="m15.5 8.5-7 7" />
    </svg>
  );
}
