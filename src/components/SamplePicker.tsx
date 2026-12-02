import { useId, type Ref } from "react";
import { copy } from "@/content/copy";
import { SAMPLES, type Sample } from "@/content/samples";
import { buttonSecondary, hint } from "./ui";

interface SamplePickerProps {
  onPick: (sample: Sample) => void;
  disabled: boolean;
  /**
   * Once a dataset is loading or loaded, the samples fold away behind one
   * toggle so the requirements form starts near the top of the page.
   */
  collapsed: boolean;
  /** The picker's root (a <details> when collapsed), for the hero's "Try a sample". */
  ref?: Ref<HTMLElement>;
}

/** "Try a sample" buttons: generated example files served from this site. */
export function SamplePicker({ onPick, disabled, collapsed, ref }: SamplePickerProps) {
  const id = useId();

  const list = (
    <>
      <ul aria-labelledby={collapsed ? undefined : `${id}-heading`} className="mt-2 flex flex-col gap-3">
        {SAMPLES.map((sample) => (
          <li key={sample.id} className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => onPick(sample)}
              disabled={disabled}
              aria-describedby={`${id}-${sample.id}`}
              className={`${buttonSecondary} self-start disabled:opacity-60`}
            >
              {sample.title}
            </button>
            <p id={`${id}-${sample.id}`} className={hint}>
              {sample.description}
            </p>
          </li>
        ))}
      </ul>
      <p className={`mt-3 ${hint}`}>{copy.samples.source}</p>
    </>
  );

  if (collapsed) {
    return (
      <details ref={ref as Ref<HTMLDetailsElement>} className="group">
        {/* Our own chevron replaces the browser marker: points right when closed, down when open. */}
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold transition-colors duration-200 hover:text-spec [&::-webkit-details-marker]:hidden">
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
          {copy.samples.collapsed}
        </summary>
        {list}
      </details>
    );
  }

  return (
    <div ref={ref as Ref<HTMLDivElement>}>
      <h3 id={`${id}-heading`} className="font-semibold">
        {copy.samples.heading}
      </h3>
      {list}
    </div>
  );
}
