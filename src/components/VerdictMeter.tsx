import type { CheckStatus } from "@/lib/types";

/** Solid status fills; the counts in text beside the bar carry the meaning. */
export const STATUS_FILL: Record<CheckStatus, string> = {
  pass: "bg-pass",
  warn: "bg-warn",
  fail: "bg-fail",
};

const ORDER: CheckStatus[] = ["pass", "warn", "fail"];

/**
 * One continuous rounded bar, split into a solid part per status, each as
 * wide as its share of the checks. The whole bar fills from the left.
 * Decorative: it always sits next to the same counts in text, which is what
 * screen readers get.
 */
export function VerdictMeter({ counts, className = "" }: { counts: Record<CheckStatus, number>; className?: string }) {
  return (
    <div aria-hidden="true" className={`flex h-2 origin-left animate-grow overflow-hidden rounded-full ${className}`}>
      {ORDER.filter((s) => counts[s] > 0).map((s) => (
        <span key={s} data-status={s} className={STATUS_FILL[s]} style={{ flexGrow: counts[s] }} />
      ))}
    </div>
  );
}
