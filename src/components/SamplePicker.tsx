import { useId } from "react";
import { copy } from "@/content/copy";
import { SAMPLES, type Sample } from "@/content/samples";
import { buttonSecondary, hint } from "./ui";

/** "Try a sample" buttons: generated example files served from this site. */
export function SamplePicker({ onPick, disabled }: { onPick: (sample: Sample) => void; disabled: boolean }) {
  const id = useId();
  return (
    <div>
      <h3 id={`${id}-heading`} className="font-semibold">
        {copy.samples.heading}
      </h3>
      <ul aria-labelledby={`${id}-heading`} className="mt-2 flex flex-col gap-3">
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
    </div>
  );
}
