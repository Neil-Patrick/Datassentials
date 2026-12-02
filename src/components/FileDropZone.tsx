"use client";

import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode, type Ref } from "react";
import { copy } from "@/content/copy";
import { FILE_INPUT_ACCEPT } from "@/lib/parse/format";
import { buttonPrimary, buttonSecondary, sheet, sheetHeading } from "./ui";

interface FileDropZoneProps {
  onFile: (file: File, extraFilesIgnored: boolean) => void;
  /** Shown under the drop area inside the same sheet (status, Clear). */
  children?: ReactNode;
  /** Once a dataset is loaded, choosing another file is no longer the main action. */
  secondary?: boolean;
  /** The "Choose file" button, so the parent can move focus to it (after Clear). */
  buttonRef?: Ref<HTMLButtonElement>;
}

/**
 * File picker with drag-and-drop. Keyboard users get a real button (Tab,
 * then Enter or Space); dropping is an enhancement on top of that.
 * The input is cleared right after a pick, so the page never keeps the
 * file in the DOM and choosing the same file again still works.
 */
export function FileDropZone({ onFile, children, secondary = false, buttonRef }: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const hintId = useId();

  // A file dropped anywhere else on the page would make the browser open it
  // and leave the tool (losing the analysis). Refuse those drops; the zone's
  // own handlers run first and mark their events as handled.
  useEffect(() => {
    function refuse(event: globalThis.DragEvent) {
      if (event.defaultPrevented || !event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "none";
    }
    window.addEventListener("dragover", refuse);
    window.addEventListener("drop", refuse);
    return () => {
      window.removeEventListener("dragover", refuse);
      window.removeEventListener("drop", refuse);
    };
  }, []);

  function take(files: FileList | null) {
    const first = files?.[0];
    if (first) onFile(first, files.length > 1);
  }

  function onDragOver(event: DragEvent) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDragging(true);
  }

  function onDragLeave(event: DragEvent) {
    // Ignore leave events fired when moving between child elements.
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    take(event.dataTransfer.files);
  }

  return (
    <section
      id="load"
      aria-labelledby={`${hintId}-label`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`${sheet} flex flex-col gap-4`}
    >
      <h2 id={`${hintId}-label`} className={sheetHeading}>
        {copy.dropZone.label}
      </h2>
      <div
        className={`flex flex-col items-center gap-3 rounded-sheet border-2 border-dashed px-4 py-6 text-center ${
          dragging ? "border-req bg-surface" : "border-rule-strong bg-sunken"
        }`}
      >
        <p id={hintId} className="max-w-prose">
          {dragging ? copy.dropZone.dragActive : copy.dropZone.hint}
        </p>
        <button
          ref={buttonRef}
          type="button"
          aria-describedby={hintId}
          onClick={() => inputRef.current?.click()}
          className={secondary ? buttonSecondary : buttonPrimary}
        >
          {copy.dropZone.button}
        </button>
      </div>
      {children}
      <input
        ref={inputRef}
        type="file"
        accept={FILE_INPUT_ACCEPT}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(event) => {
          take(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />
    </section>
  );
}
