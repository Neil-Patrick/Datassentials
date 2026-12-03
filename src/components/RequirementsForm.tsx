"use client";

import { useEffect, useId, useRef, type FormEvent, type ReactNode, type Ref } from "react";
import { copy } from "@/content/copy";
import {
  EXPECTABLE_TYPES,
  type ExpectableType,
  type FieldError,
  type FieldKey,
  type RequirementsDraft,
} from "@/lib/requirements";
import { buttonPrimary, buttonSecondary, field, hint, ruling, sheetHeading } from "./ui";

const t = copy.requirements;

interface RequirementsFormProps {
  /** Column names from the loaded dataset, offered as suggestions. */
  columnNames: string[];
  draft: RequirementsDraft;
  onChange: (draft: RequirementsDraft) => void;
  errors: Partial<Record<FieldKey, FieldError>>;
  /** Message about the whole form, e.g. that nothing was filled in. */
  formMessage: string | null;
  onSubmit: () => void;
  /** Increases on each submit, so focus moves to the first error each time. */
  submitCount: number;
  /** The popup; the parent opens it with showModal() and closes it after a valid check. */
  dialogRef: Ref<HTMLDialogElement>;
}

/**
 * Requirements form, in a modal popup (native <dialog>: the browser traps
 * focus, closes it on Esc, and makes the page behind it inert). Full screen
 * on phones, a centred panel from sm up; the header stays put while the
 * fields scroll. Controlled: the parent owns the draft so Clear can
 * reset it. Inputs are text fields (numeric keyboards on phones) and
 * validation comes from parseRequirements, not the browser, so messages
 * are consistent.
 */
export function RequirementsForm({
  columnNames,
  draft,
  onChange,
  errors,
  formMessage,
  onSubmit,
  submitCount,
  dialogRef,
}: RequirementsFormProps) {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const listId = `${id}-columns`;
  const set = (patch: Partial<RequirementsDraft>) => onChange({ ...draft, ...patch });

  useEffect(() => {
    if (submitCount === 0) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [submitCount]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }

  function setRow(index: number, patch: Partial<RequirementsDraft["expectedTypes"][number]>) {
    set({ expectedTypes: draft.expectedTypes.map((row, i) => (i === index ? { ...row, ...patch } : row)) });
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-heading`}
      className="m-0 h-dvh max-h-none w-full max-w-none flex-col bg-surface p-0 text-ink backdrop:bg-ink/40 open:flex open:animate-rise sm:m-auto sm:h-auto sm:max-h-[calc(100dvh-4rem)] sm:w-[calc(100%-2rem)] sm:max-w-2xl sm:rounded-card sm:border sm:border-line sm:shadow-panel"
    >
      <div className="flex items-start gap-4 border-b border-line p-4 sm:px-6">
        <div className="min-w-0">
          <h2 id={`${id}-heading`} className={sheetHeading}>
            {t.heading}
          </h2>
          <p className={`mt-1 ${hint}`}>{t.intro}</p>
        </div>
        <form method="dialog" className="ml-auto shrink-0">
          <button type="submit" className={buttonSecondary}>
            {t.close}
          </button>
        </form>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
        <datalist id={listId}>
          {columnNames.map((name, i) => (
            <option key={i} value={name} />
          ))}
        </datalist>

        <form ref={formRef} noValidate onSubmit={handleSubmit} className="flex flex-col gap-7">
          {/* One field needs no group heading: its label says it all. */}
          <TextField
            id={`${id}-minRows`}
            label={t.rows.minRows}
            value={draft.minRows}
            onChange={(minRows) => set({ minRows })}
            error={errors.minRows}
            inputMode="numeric"
          />

          <Group legend={t.columns.legend}>
            <div className="flex flex-col gap-1">
              <label htmlFor={`${id}-required`} className="font-semibold">
                {t.columns.required}
              </label>
              <p id={`${id}-required-hint`} className={hint}>
                {t.columns.requiredHint}
              </p>
              <textarea
                id={`${id}-required`}
                value={draft.requiredColumns}
                onChange={(e) => set({ requiredColumns: e.target.value })}
                aria-describedby={`${id}-required-hint`}
                rows={3}
                className={field}
              />
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="font-semibold">{t.columns.expectedTypes}</legend>
              <p className={hint}>{t.columns.expectedTypesHint}</p>
              {draft.expectedTypes.length > 0 && (
                <ul className="flex flex-col gap-3">
                  {draft.expectedTypes.map((row, i) => {
                    const columnError = errors[`expectedTypes.${i}.column`];
                    const typeError = errors[`expectedTypes.${i}.type`];
                    return (
                      <li key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
                        <TextField
                          id={`${id}-et-${i}-column`}
                          label={t.columns.column(i + 1)}
                          hideLabel
                          value={row.column}
                          onChange={(column) => setRow(i, { column })}
                          error={columnError}
                          list={listId}
                        />
                        <div className="flex flex-col gap-1">
                          <label htmlFor={`${id}-et-${i}-type`} className="sr-only">
                            {t.columns.type(i + 1)}
                          </label>
                          <select
                            id={`${id}-et-${i}-type`}
                            value={row.type}
                            onChange={(e) => setRow(i, { type: e.target.value as ExpectableType | "" })}
                            aria-invalid={typeError ? true : undefined}
                            aria-describedby={typeError ? `${id}-et-${i}-type-error` : undefined}
                            className={field}
                          >
                            <option value="">{t.columns.chooseType}</option>
                            {EXPECTABLE_TYPES.map((type) => (
                              <option key={type} value={type}>
                                {copy.profile.typeLabels[type]}
                              </option>
                            ))}
                          </select>
                          {typeError && <ErrorText id={`${id}-et-${i}-type-error`} error={typeError} />}
                        </div>
                        <button
                          type="button"
                          aria-label={t.columns.remove(i + 1)}
                          onClick={() => set({ expectedTypes: draft.expectedTypes.filter((_, j) => j !== i) })}
                          className={buttonSecondary}
                        >
                          {t.columns.removeVisible}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <button
                type="button"
                onClick={() => set({ expectedTypes: [...draft.expectedTypes, { column: "", type: "" }] })}
                className={`${buttonSecondary} self-start`}
              >
                {t.columns.add}
              </button>
            </fieldset>
          </Group>

          <Group legend={t.missing.legend}>
            <TextField
              id={`${id}-missingOverall`}
              label={t.missing.overall}
              value={draft.maxMissingPctOverall}
              onChange={(maxMissingPctOverall) => set({ maxMissingPctOverall })}
              error={errors.maxMissingPctOverall}
              inputMode="decimal"
            />
            <TextField
              id={`${id}-missingPerColumn`}
              label={t.missing.perColumn}
              value={draft.maxMissingPctPerColumn}
              onChange={(maxMissingPctPerColumn) => set({ maxMissingPctPerColumn })}
              error={errors.maxMissingPctPerColumn}
              inputMode="decimal"
            />
          </Group>

          <Group legend={t.target.legend}>
            <TextField
              id={`${id}-target`}
              label={t.target.column}
              value={draft.targetColumn}
              onChange={(targetColumn) => set({ targetColumn })}
              error={errors.targetColumn}
              list={listId}
            />
            <TextField
              id={`${id}-ratio`}
              label={t.target.ratio}
              hint={t.target.ratioHint}
              value={draft.maxImbalanceRatio}
              onChange={(maxImbalanceRatio) => set({ maxImbalanceRatio })}
              error={errors.maxImbalanceRatio}
              inputMode="decimal"
            />
          </Group>

          <fieldset className="flex flex-col gap-2">
            <legend className={ruling}>{t.duplicates.legend}</legend>
            {(["any", "none"] as const).map((value) => (
              <label key={value} className="flex min-h-11 items-center gap-3">
                <input
                  type="radio"
                  name={`${id}-duplicates`}
                  value={value}
                  checked={draft.duplicates === value}
                  onChange={() => set({ duplicates: value })}
                  className="size-5 shrink-0"
                />
                {t.duplicates[value]}
              </label>
            ))}
          </fieldset>

          <div className="flex flex-col gap-2">
            <button type="submit" className={`${buttonPrimary} self-start`}>
              {t.submit}
            </button>
            <p role="status" className="min-h-6">
              {formMessage}
            </p>
          </div>
        </form>
      </div>
    </dialog>
  );
}

function Group({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className={ruling}>{legend}</legend>
      {children}
    </fieldset>
  );
}

interface TextFieldProps {
  id: string;
  label: string;
  hideLabel?: boolean;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  error?: FieldError;
  inputMode?: "numeric" | "decimal";
  list?: string;
}

function TextField({ id, label, hideLabel, hint, value, onChange, error, inputMode, list }: TextFieldProps) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ");
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "font-semibold"}>
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className={hint}>
          {hint}
        </p>
      )}
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode={inputMode}
        list={list}
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={field}
      />
      {error && <ErrorText id={`${id}-error`} error={error} />}
    </div>
  );
}

function ErrorText({ id, error }: { id: string; error: FieldError }) {
  const e = t.errors;
  let message: string;
  switch (error.code) {
    case "below_min":
      message = e.below_min(error.min);
      break;
    case "above_max":
      message = e.above_max(error.max);
      break;
    default:
      message = e[error.code];
  }
  return (
    <p id={id} className="text-sm font-semibold text-fail">
      <span>{t.errorPrefix}</span> {message}
    </p>
  );
}
