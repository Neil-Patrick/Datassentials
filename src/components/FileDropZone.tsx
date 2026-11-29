"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import { copy } from "@/content/copy";
import { FILE_INPUT_ACCEPT } from "@/lib/parse/format";

interface FileDropZoneProps {
  onFile: (file: File, extraFilesIgnored: boolean) => void;
}

/**
 * File picker with drag-and-drop. Keyboard users get a real button (Tab,
 * then Enter or Space); dropping is an enhancement on top of that.
 * The input is cleared right after a pick, so the page never keeps the
 * file in the DOM and choosing the same file again still works.
 */
export function FileDropZone({ onFile }: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const hintId = useId();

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
      aria-labelledby={`${hintId}-label`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`flex flex-col items-start gap-3 rounded-lg border-2 border-dashed p-6 ${
        dragging ? "border-foreground" : "border-foreground/40"
      }`}
    >
      <h2 id={`${hintId}-label`} className="text-lg font-semibold">
        {copy.dropZone.label}
      </h2>
      <p id={hintId}>{dragging ? copy.dropZone.dragActive : copy.dropZone.hint}</p>
      <button
        type="button"
        aria-describedby={hintId}
        onClick={() => inputRef.current?.click()}
        className="min-h-11 rounded-md bg-foreground px-4 py-2 font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        {copy.dropZone.button}
      </button>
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
