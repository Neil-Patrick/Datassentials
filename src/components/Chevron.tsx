/**
 * The disclosure marker for <details>: points right when closed and turns
 * down when open. The parent <details> needs the `group` class.
 * `className` adds extras, such as a hover nudge.
 */
export function Chevron({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`size-5 shrink-0 text-spec transition-[rotate,translate] duration-200 ease-settle group-open:rotate-90 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}
