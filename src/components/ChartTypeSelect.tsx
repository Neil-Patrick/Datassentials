"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { BuilderType } from "@/lib/chartBuilder";
import { edgeEnabled, nextEnabled, typeahead } from "@/lib/listNav";
import { ChartTypeIcon } from "./charts/ChartTypeIcon";
import { SelectChevron } from "./Select";
import { field } from "./ui";

export interface ChartTypeOption {
  value: BuilderType;
  label: string;
  /** Why this type can't be made from the file's columns; null when it can. */
  reason: string | null;
}

interface ChartTypeSelectProps {
  id: string;
  label: string;
  options: ChartTypeOption[];
  value: BuilderType;
  onChange: (value: BuilderType) => void;
}

/** Option rows are 44px; the list adds 8px of padding and border. */
const ROW = 44;

/**
 * The chart-type picker: a dropdown that shows an icon beside each type,
 * which a native <select> can't. Built to the ARIA "select-only combobox"
 * pattern: focus stays on the combobox while the arrow keys move a
 * highlight through the list (aria-activedescendant).
 *
 * Keys: Enter, Space or the arrows open it; the arrows, Home and End move;
 * Enter or Space picks; Escape closes; Tab closes and moves on; typing a
 * letter jumps to the next type starting with it. Types the file can't
 * make are listed with the reason, and are skipped and can't be picked.
 */
export function ChartTypeSelect({ id, label, options, value, onChange }: ChartTypeSelectProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [above, setAbove] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const comboRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const selected = Math.max(0, options.findIndex((o) => o.value === value));
  const disabled = options.map((o) => o.reason !== null);
  const labelId = `${id}-label`;
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-option-${i}`;

  function show(start: number) {
    // Open upwards when the list wouldn't fit below and there's more room above.
    const box = comboRef.current?.getBoundingClientRect();
    if (box) {
      const below = window.innerHeight - box.bottom;
      setAbove(below < options.length * ROW + 12 && box.top > below);
    }
    setActive(start >= 0 ? start : selected);
    setOpen(true);
  }

  function choose(i: number) {
    if (disabled[i]) return;
    onChange(options[i].value);
    setOpen(false);
    comboRef.current?.focus();
  }

  /** Type-to-find: letters typed within 600ms of each other build one query. */
  function find(key: string): number {
    const t = typed.current;
    const now = Date.now();
    t.text = now - t.at > 600 ? key : t.text + key;
    t.at = now;
    return typeahead(
      options.map((o) => o.label),
      disabled,
      t.text,
      open ? active : selected,
    );
  }

  function onKeyDown(event: KeyboardEvent) {
    const { key } = event;
    const printable = key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || key === " ") {
        event.preventDefault();
        show(selected);
      } else if (key === "Home" || key === "End") {
        event.preventDefault();
        show(edgeEnabled(disabled, key === "Home" ? "first" : "last"));
      } else if (printable) {
        const i = find(key);
        if (i >= 0) {
          event.preventDefault();
          show(i);
        }
      }
      return;
    }
    switch (key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((a) => nextEnabled(disabled, a, 1));
        return;
      case "ArrowUp":
        event.preventDefault();
        if (event.altKey) choose(active);
        else setActive((a) => nextEnabled(disabled, a, -1));
        return;
      case "Home":
      case "End":
        event.preventDefault();
        setActive(edgeEnabled(disabled, key === "Home" ? "first" : "last"));
        return;
      case "Enter":
      case " ":
        event.preventDefault();
        choose(active);
        return;
      case "Escape":
        event.preventDefault();
        setOpen(false);
        return;
      case "Tab":
        setOpen(false);
        return;
      default:
        if (printable) {
          const i = find(key);
          if (i >= 0) setActive(i);
        }
    }
  }

  // A click or tap anywhere else closes the list.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Keep the highlighted option in view if the list ever scrolls.
  useEffect(() => {
    if (open) document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  return (
    <div ref={rootRef} className="relative flex min-w-0 flex-col gap-1.5">
      {/* A <label> can't name a div, so the label is a span that focuses the combobox when clicked. */}
      <span id={labelId} className="font-semibold" onClick={() => comboRef.current?.focus()}>
        {label}
      </span>
      <div
        ref={comboRef}
        id={id}
        role="combobox"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? optionId(active) : undefined}
        onClick={() => (open ? setOpen(false) : show(selected))}
        onKeyDown={onKeyDown}
        className={`${field} relative flex cursor-pointer items-center gap-2 pr-11 select-none`}
      >
        <ChartTypeIcon type={options[selected].value} />
        <span className="min-w-0 truncate">{options[selected].label}</span>
        <SelectChevron
          className={`pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted transition-[rotate] duration-200 ease-settle ${open ? "rotate-180" : ""}`}
        />
      </div>
      <ul
        id={listId}
        role="listbox"
        aria-labelledby={labelId}
        tabIndex={-1}
        hidden={!open}
        className={`absolute inset-x-0 z-30 flex max-h-96 flex-col overflow-y-auto rounded-control border border-line bg-surface p-1 shadow-panel ${above ? "bottom-11 mb-1" : "top-full mt-1"}`}
      >
        {options.map((o, i) => {
          const isActive = open && i === active && !disabled[i];
          return (
            <li
              key={o.value}
              id={optionId(i)}
              role="option"
              aria-selected={i === selected}
              aria-disabled={disabled[i] || undefined}
              // Keep focus on the combobox while clicking an option.
              onPointerDown={(event) => event.preventDefault()}
              onPointerMove={() => !disabled[i] && setActive(i)}
              onClick={() => choose(i)}
              className={`flex min-h-11 items-center gap-3 rounded-chip px-3 py-1.5 transition-colors duration-150 ${
                disabled[i] ? "cursor-not-allowed text-muted" : "cursor-pointer"
              } ${isActive ? "bg-surface-b ring-2 ring-focus ring-inset" : ""} ${i === selected ? "font-semibold text-spec" : ""}`}
            >
              <ChartTypeIcon type={o.value} />
              <span className="flex min-w-0 flex-col">
                <span>{o.label}</span>
                {o.reason && <span className="text-sm">{o.reason}</span>}
              </span>
              {i === selected && <CheckIcon />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="ml-auto size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}
