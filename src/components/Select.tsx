import type { ComponentProps } from "react";
import { field } from "./ui";

/**
 * A native <select> in the field style, with the browser's arrow replaced by
 * a chevron that has room to breathe. Native, so the keyboard, the phone
 * pickers and form behaviour all stay the browser's own.
 */
export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return (
    <div className="relative min-w-0">
      <select {...props} className={`${field} cursor-pointer appearance-none pr-11 ${className}`} />
      <SelectChevron className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
    </div>
  );
}

/** The down chevron shared by every dropdown (native and the chart-type list). */
export function SelectChevron({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`size-5 shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
