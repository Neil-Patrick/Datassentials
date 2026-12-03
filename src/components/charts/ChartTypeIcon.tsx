import type { ReactNode } from "react";
import type { BuilderType } from "@/lib/chartBuilder";

/** Line drawings of each chart form, on a 24px grid, in currentColor. */
const SHAPES: Record<BuilderType, ReactNode> = {
  bar: (
    <>
      <path d="M4 3v18" />
      <rect x="4" y="5" width="12" height="3.5" rx="1" />
      <rect x="4" y="10.25" width="16" height="3.5" rx="1" />
      <rect x="4" y="15.5" width="8" height="3.5" rx="1" />
    </>
  ),
  parts: (
    <>
      <rect x="2.5" y="8" width="19" height="8" rx="1.5" />
      <path d="M11 8v8M16.5 8v8" />
    </>
  ),
  pie: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3.5V8M15.5 14l3.9 2.2" />
    </>
  ),
  histogram: (
    <>
      <path d="M3 20.5h18" />
      <rect x="4" y="12" width="4" height="8.5" rx="0.5" />
      <rect x="10" y="5" width="4" height="15.5" rx="0.5" />
      <rect x="16" y="9" width="4" height="11.5" rx="0.5" />
    </>
  ),
  line: (
    <>
      <path d="M3 3.5v17h18" />
      <path d="m6.5 15 4-5 3.5 3 6-7" />
    </>
  ),
  scatter: (
    <>
      <path d="M3 3.5v17h18" />
      <circle cx="8" cy="15" r="1.4" />
      <circle cx="11" cy="10" r="1.4" />
      <circle cx="14.5" cy="13" r="1.4" />
      <circle cx="17.5" cy="7" r="1.4" />
      <circle cx="8.5" cy="7.5" r="1.4" />
    </>
  ),
  pivot: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <path d="M3 9h18M3 14.5h18M9 4v16M15 4v16" />
    </>
  ),
};

export function ChartTypeIcon({ type, className = "" }: { type: BuilderType; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`size-5 shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {SHAPES[type]}
    </svg>
  );
}
