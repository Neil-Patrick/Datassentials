"use client";

import { useState } from "react";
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

/** The tool: file input, analysis status, requirements, results, and Clear. */
export function DatasetChecker() {
  const { state, analyze, clear } = useAnalysisWorker();
  const [note, setNote] = useState<string | null>(null);
  const [draft, setDraft] = useState<RequirementsDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, FieldError>>>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [submitCount, setSubmitCount] = useState(0);
  const [report, setReport] = useState<FitReport | null>(null);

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
    clear();
  }

  return (
    <div className="mt-6 flex flex-col gap-4">
      <FileDropZone
        onFile={(file, extraFilesIgnored) => {
          setNote(extraFilesIgnored ? copy.errors.multipleFiles : null);
          setFormMessage(null);
          setReport(null);
          analyze(file);
        }}
      />

      <StatusRegion state={state} note={note} />

      {state.status !== "idle" && (
        <button
          type="button"
          onClick={clearAll}
          className="min-h-11 self-start rounded-md border border-foreground px-4 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          {copy.clear}
        </button>
      )}

      {state.status === "done" && (
        <>
          <RequirementsForm
            columnNames={state.profile.columns.map((c) => c.name)}
            draft={draft}
            onChange={setDraft}
            errors={errors}
            formMessage={formMessage}
            onSubmit={checkFit}
            submitCount={submitCount}
          />
          {report && <FitReportView report={report} />}
          <ExportButtons profile={state.profile} report={report} />
          <ProfileView profile={state.profile} />
        </>
      )}
    </div>
  );
}
