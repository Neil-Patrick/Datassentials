import { useId, type Ref } from "react";
import { copy } from "@/content/copy";
import { Chevron } from "./Chevron";
import { SAMPLES, type Sample } from "@/content/samples";
import { buttonSecondary, hint } from "./ui";

interface SamplePickerProps {
  onPick: (sample: Sample) => void;
  disabled: boolean;
  /**
   * Whether a dataset is loading or loaded. The toggle's wording changes,
   * and the list folds shut again so the requirements start near the top.
   */
  loaded: boolean;
  /** The picker's <details>, for the hero's "Try a sample" (which opens it). */
  ref?: Ref<HTMLDetailsElement>;
}

/**
 * "Try a sample" buttons: generated example files served from this site.
 * They stay folded behind one toggle until the visitor asks for them.
 */
export function SamplePicker({ onPick, disabled, loaded, ref }: SamplePickerProps) {
  const id = useId();

  return (
    // A new key when loading starts, so the list is shut again afterwards.
    <details key={loaded ? "loaded" : "empty"} ref={ref} className="group">
      {/* Our own chevron replaces the browser marker: points right when closed, down when open. */}
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold transition-colors duration-200 hover:text-spec [&::-webkit-details-marker]:hidden">
        <Chevron />
        {loaded ? copy.samples.collapsed : copy.samples.heading}
      </summary>
      <ul className="mt-2 flex flex-col gap-3">
        {SAMPLES.map((sample) => (
          <li key={sample.id} className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => onPick(sample)}
              disabled={disabled}
              aria-describedby={`${id}-${sample.id}`}
              className={`${buttonSecondary} group/sample self-start hover:bg-surface disabled:opacity-60`}
            >
              {sample.title}
              <ArrowIcon />
            </button>
            <p id={`${id}-${sample.id}`} className={hint}>
              {sample.description}
            </p>
          </li>
        ))}
      </ul>
      <p className={`mt-3 ${hint}`}>{copy.samples.source}</p>
    </details>
  );
}

/** Slides in beside a sample's name on hover; the space is kept, so nothing shifts. */
function ArrowIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4 shrink-0 text-spec opacity-0 transition-[opacity,translate] duration-200 ease-settle group-hover/sample:opacity-100 group-focus-visible/sample:opacity-100 group-disabled/sample:opacity-0 motion-safe:-translate-x-1 motion-safe:group-hover/sample:translate-x-0 motion-safe:group-focus-visible/sample:translate-x-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M5 12h14m0 0-6-6m6 6-6 6" />
    </svg>
  );
}
