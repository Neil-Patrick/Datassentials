"use client";

import { useRef, useState } from "react";
import { copy } from "@/content/copy";
import { useAnalysisWorker } from "@/hooks/useAnalysisWorker";
import { countByStatus, evaluate, hasRequirements } from "@/lib/evaluate";
import {
  EMPTY_DRAFT,
  parseRequirements,
  type FieldError,
  type FieldKey,
  type RequirementsDraft,
} from "@/lib/requirements";
import type { FitReport } from "@/lib/types";
import { ExportButtons } from "./ExportButtons";
import { FileDropZone } from "./FileDropZone";
import { FitReportView } from "./FitReportView";
import { ProfileView } from "./ProfileView";
import { RequirementsForm } from "./RequirementsForm";
import { StatusRegion } from "./StatusRegion";
import { buttonSecondary, sheet } from "./ui";

/** The tool: file input, analysis status, requirements, results, and Clear. */
export function DatasetChecker() {
  const { state, analyze, clear } = useAnalysisWorker();
  const [note, setNote] = useState<string | null>(null);
  const [draft, setDraft] = useState<RequirementsDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, FieldError>>>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [submitCount, setSubmitCount] = useState(0);
  const [report, setReport] = useState<FitReport | null>(null);
  // The form values that produced the current report, to spot later edits.
  const [reportDraft, setReportDraft] = useState<RequirementsDraft | null>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const stale = report !== null && JSON.stringify(draft) !== JSON.stringify(reportDraft);

  function checkFit() {
    if (state.status !== "done") return;
    const result = parseRequirements(draft);
    setSubmitCount((n) => n + 1);
    if (!result.ok) {
      setErrors(result.errors);
      setFormMessage(null);
      setReport(null);
      return;
    }
    setErrors({});
    if (!hasRequirements(result.requirements)) {
      setFormMessage(copy.requirements.noRequirements);
      setReport(null);
      return;
    }
    const next = evaluate(state.profile, result.requirements, new Date().toISOString());
    setReport(next);
    setReportDraft(draft);
    // Announced once through the form's status message.
    setFormMessage(
      copy.report.announcement(copy.report.verdicts[next.verdict], copy.report.summary(countByStatus(next.checks))),
    );
  }

  function clearAll() {
    setNote(null);
    setDraft(EMPTY_DRAFT);
    setErrors({});
    setFormMessage(null);
    setSubmitCount(0);
    setReport(null);
    setReportDraft(null);
    clear();
    // The Clear button disappears; keep keyboard users in the load sheet.
    chooseRef.current?.focus();
  }

  const done = state.status === "done";

  // Desktop: load and requirements on the left (5/12), report and export on
  // the right (7/12), profile across the bottom. Phones: one column in that
  // same task order. Before a dataset is loaded, only the load sheet shows.
  return (
    <div
      className={`mt-6 grid gap-5 ${
        done ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start" : "max-w-2xl"
      }`}
    >
      <div className="flex min-w-0 flex-col gap-5">
        <FileDropZone
          secondary={done}
          buttonRef={chooseRef}
          onFile={(file, extraFilesIgnored) => {
            setNote(extraFilesIgnored ? copy.errors.multipleFiles : null);
            setFormMessage(null);
            setReport(null);
            analyze(file);
          }}
        >
          <StatusRegion state={state} note={note} />
          {state.status !== "idle" && (
            <button type="button" onClick={clearAll} className={`${buttonSecondary} self-start`}>
              {copy.clear}
            </button>
          )}
        </FileDropZone>

        {done && (
          <RequirementsForm
            columnNames={state.profile.columns.map((c) => c.name)}
            draft={draft}
            onChange={setDraft}
            errors={errors}
            formMessage={formMessage}
            onSubmit={checkFit}
            submitCount={submitCount}
          />
        )}
      </div>

      {done && (
        <>
          <div className="flex min-w-0 flex-col gap-5">
            {report && (
              <div className={sheet}>
                <FitReportView report={report} stale={stale} />
              </div>
            )}
            <ExportButtons profile={state.profile} report={report} />
          </div>
          <div className={`${sheet} min-w-0 lg:col-span-2`}>
            <ProfileView profile={state.profile} />
          </div>
        </>
      )}
    </div>
  );
}
