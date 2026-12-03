"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { edgeEnabled, nextEnabled, typeahead } from "@/lib/listNav";
import { SelectChevron } from "./Select";
import { field } from "./ui";

export interface ListOption<T extends string> {
  value: T;
  label: string;
  /** Why this option can't be picked; it is then listed dimmed with the reason. */
  reason?: string | null;
  /** A small icon shown before the label, in the field and in the list. */
  icon?: ReactNode;
}

interface ListSelectProps<T extends string> {
  id: string;
  label: string;
  /** Keep the label for assistive technology only (e.g. a row of fields with one visible heading). */
  hideLabel?: boolean;
  options: ListOption<T>[];
  value: T;
  onChange: (value: T) => void;
  invalid?: boolean;
  describedBy?: string;
}

/**
 * A field showing an empty choice (value "", e.g. "Choose a type") is a
 * prompt, not something the user asked for, so it is muted, not magenta.
 */
const placeholderField = field.replace("font-semibold text-spec", "font-normal text-muted");

/** Space between the field and the list, and the list's tallest size, in px. */
const GAP = 4;
const MAX_LIST = 320;

/**
 * Every dropdown on the site: one look, one keyboard model. Built to the ARIA
 * "select-only combobox" pattern: focus stays on the field while the arrow
 * keys move a highlight through the list (aria-activedescendant).
 *
 * Keys: Enter, Space or the arrows open it; the arrows, Home and End move;
 * Enter or Space picks; Escape closes (without closing a popup around it);
 * Tab closes and moves on; typing jumps to a matching option. Options that
 * can't be picked are listed with the reason and skipped.
 *
 * The list opens in the browser's top layer (a manual popover), placed under
 * the field, or above it when there's more room there, so a scrolling
 * container such as the requirements popup never clips it.
 */
export function ListSelect<T extends string>({
  id,
  label,
  hideLabel = false,
  options,
  value,
  onChange,
  invalid,
  describedBy,
}: ListSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState<CSSProperties>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const comboRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const selected = Math.max(0, options.findIndex((o) => o.value === value));
  const disabled = options.map((o) => Boolean(o.reason));
  const current = options[selected];
  const labelId = `${id}-label`;
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-option-${i}`;

  /** Under the field, or above it when the list doesn't fit below and there's more room above. */
  const position = useCallback(() => {
    const box = comboRef.current?.getBoundingClientRect();
    const list = listRef.current;
    if (!box || !list) return;
    const height = Math.min(list.scrollHeight + 2, MAX_LIST);
    const below = window.innerHeight - box.bottom;
    const up = below < height + GAP * 2 && box.top > below;
    setPlace({
      left: box.left,
      width: box.width,
      right: "auto",
      top: up ? "auto" : box.bottom + GAP,
      bottom: up ? window.innerHeight - box.top + GAP : "auto",
    });
  }, []);

  // Show or hide the popover with the state, placed before the browser paints.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || typeof list.showPopover !== "function") return;
    const shown = list.matches(":popover-open");
    if (open && !shown) list.showPopover();
    if (!open && shown) list.hidePopover();
    if (open) position();
  }, [open, position]);

  // Follow the field while open: page or popup scrolling, or a resize.
  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    return () => {
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
    };
  }, [open, position]);

  // A click or tap anywhere else closes the list.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Keep the highlighted option in view in a long list.
  useEffect(() => {
    if (open) document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  function show(start: number) {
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
        // Close only the list: a popup around it stays open.
        event.preventDefault();
        event.stopPropagation();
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

  return (
    <div ref={rootRef} className="flex min-w-0 flex-col gap-1.5">
      {/* A <label> can't name a div, so the label is a span that focuses the field when clicked. */}
      <span
        id={labelId}
        className={hideLabel ? "sr-only" : "font-semibold"}
        onClick={() => comboRef.current?.focus()}
      >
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
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onClick={() => (open ? setOpen(false) : show(selected))}
        onKeyDown={onKeyDown}
        className={`${current?.value === "" ? placeholderField : field} relative flex cursor-pointer items-center gap-2 pr-11 select-none`}
      >
        {current?.icon}
        <span className="min-w-0 truncate">{current?.label}</span>
        <SelectChevron
          className={`pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted transition-[rotate] duration-200 ease-settle ${open ? "rotate-180" : ""}`}
        />
      </div>
      <ul
        ref={listRef}
        id={listId}
        role="listbox"
        aria-labelledby={labelId}
        tabIndex={-1}
        popover="manual"
        style={place}
        className="fixed m-0 max-h-80 overflow-y-auto rounded-control border border-line bg-surface p-1 text-ink shadow-panel"
      >
        {options.map((o, i) => {
          const isActive = open && i === active && !disabled[i];
          return (
            <li
              key={`${o.value}-${i}`}
              id={optionId(i)}
              role="option"
              aria-selected={i === selected}
              aria-disabled={disabled[i] || undefined}
              // Keep focus on the field while clicking an option.
              onPointerDown={(event) => event.preventDefault()}
              onPointerMove={() => !disabled[i] && setActive(i)}
              onClick={() => choose(i)}
              className={`flex min-h-11 items-center gap-3 rounded-chip px-3 py-1.5 transition-colors duration-150 ${
                disabled[i] ? "cursor-not-allowed text-muted" : "cursor-pointer"
              } ${isActive ? "bg-surface-b ring-2 ring-focus ring-inset" : ""} ${i === selected ? "font-semibold text-spec" : ""}`}
            >
              {o.icon}
              <span className="flex min-w-0 flex-col">
                <span className="break-words">{o.label}</span>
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
