import type { CheckStatus } from "@/lib/types";

/** Pass solid, warn single-hatched, fail cross-hatched: reads without colour. */
export const STATUS_FILL: Record<CheckStatus, string> = {
  pass: "bg-pass",
  warn: "hatch-warn",
  fail: "hatch-fail",
};

const ORDER: CheckStatus[] = ["pass", "warn", "fail"];

/**
 * Thin segmented bar: one block per status, as wide as its share of the
 * checks, separated by a 2px gap. Decorative: it always sits next to the
 * same counts in text, which is what screen readers get.
 */
export function VerdictMeter({ counts, className = "" }: { counts: Record<CheckStatus, number>; className?: string }) {
  return (
    <div aria-hidden="true" className={`flex h-2 gap-0.5 ${className}`}>
      {ORDER.filter((s) => counts[s] > 0).map((s) => (
        // Each part fills from the left, a beat after the one before it.
        <span
          key={s}
          data-status={s}
          className={`origin-left animate-grow rounded-full ${STATUS_FILL[s]}`}
          style={{ flexGrow: counts[s], animationDelay: `${ORDER.indexOf(s) * 120}ms` }}
        />
      ))}
    </div>
  );
}
