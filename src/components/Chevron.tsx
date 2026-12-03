/**
 * The disclosure marker for <details>: points right when closed and turns
 * down when open. The parent <details> needs the `group` class.
 */
export function Chevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5 shrink-0 text-spec transition-[rotate] duration-200 ease-settle group-open:rotate-90"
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
