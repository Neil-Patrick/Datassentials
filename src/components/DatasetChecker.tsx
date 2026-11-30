"use client";

import { useState } from "react";
import { copy } from "@/content/copy";
import { useAnalysisWorker } from "@/hooks/useAnalysisWorker";
import { hasRequirements } from "@/lib/evaluate";
import {
  EMPTY_DRAFT,
  parseRequirements,
  type FieldError,
  type FieldKey,
  type RequirementsDraft,
} from "@/lib/requirements";
import { FileDropZone } from "./FileDropZone";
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

  function checkFit() {
    const result = parseRequirements(draft);
    setSubmitCount((n) => n + 1);
    if (!result.ok) {
      setErrors(result.errors);
      setFormMessage(null);
      return;
    }
    setErrors({});
    // The fit report is added in the next step.
    setFormMessage(hasRequirements(result.requirements) ? null : copy.requirements.noRequirements);
  }

  function clearAll() {
    setNote(null);
    setDraft(EMPTY_DRAFT);
    setErrors({});
    setFormMessage(null);
    setSubmitCount(0);
    clear();
  }

  return (
    <div className="mt-6 flex flex-col gap-4">
      <FileDropZone
        onFile={(file, extraFilesIgnored) => {
          setNote(extraFilesIgnored ? copy.errors.multipleFiles : null);
          setFormMessage(null);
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
          <ProfileView profile={state.profile} />
        </>
      )}
    </div>
  );
}
