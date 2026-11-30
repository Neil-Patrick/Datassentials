import { TYPE_NAMES } from "./evaluate";
import { formatCount, formatNumber } from "./format";
import type { CheckResult, Requirements } from "./types";

/**
 * What the user asked for, in words, for one check of the fit report (the
 * "You need" column). Built from the requirements themselves rather than
 * from the check's `expected` field, because a failed column lookup has no
 * expected value. Limits are shown exactly as entered, never rounded.
 * Returns null for checks the user did not ask for (file structure).
 */
export function requirementText(check: CheckResult, requirements: Requirements): string | null {
  const [kind] = check.id.split(":", 1);
  switch (kind) {
    case "min_rows":
      return requirements.minRows === undefined ? null : `At least ${formatCount(requirements.minRows)} rows`;
    case "required_column":
      return "Present";
    case "expected_type": {
      const wanted = requirements.expectedTypes?.find((e) => e.column === check.column);
      return wanted ? TYPE_NAMES[wanted.type] : null;
    }
    case "missing_overall":
      return requirements.maxMissingPctOverall === undefined
        ? null
        : `At most ${formatNumber(requirements.maxMissingPctOverall)}%`;
    case "missing_per_column":
      return requirements.maxMissingPctPerColumn === undefined
        ? null
        : `At most ${formatNumber(requirements.maxMissingPctPerColumn)}% in each column`;
    case "target_balance":
      return requirements.target === undefined
        ? null
        : `Ratio at most ${formatNumber(requirements.target.maxImbalanceRatio)}`;
    case "duplicates":
      return requirements.allowDuplicates === false ? "None" : null;
    default:
      return null;
  }
}
