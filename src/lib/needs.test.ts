import { describe, expect, it } from "vitest";
import { evaluate } from "@/lib/evaluate";
import { requirementText } from "@/lib/needs";
import { parseDelimited } from "@/lib/parse/delimited";
import { profileTable } from "@/lib/profile";
import type { DatasetProfile, Requirements } from "@/lib/types";

const NOW = "2026-12-01T12:00:00.000Z";

function profileCsv(text: string): DatasetProfile {
  const { table, issues, delimiter } = parseDelimited(text, { format: "csv" });
  return profileTable(table, { fileName: "t.csv", format: "csv", sizeBytes: text.length, delimiter }, issues);
}

const P = profileCsv("id,city,label\n1,Paris,a\n2,,b\n3,Rome,a\n1,Paris,a\n");

/** requirementText for every check produced by these requirements, keyed by check id. */
function needs(requirements: Requirements, profile = P) {
  const report = evaluate(profile, requirements, NOW);
  return Object.fromEntries(report.checks.map((c) => [c.id, requirementText(c, requirements)]));
}

describe("requirementText", () => {
  it("describes each requirement the user set", () => {
    expect(
      needs({
        minRows: 10000,
        requiredColumns: ["city"],
        expectedTypes: [{ column: "id", type: "float" }],
        maxMissingPctOverall: 5,
        maxMissingPctPerColumn: 2.5,
        target: { column: "label", maxImbalanceRatio: 1.5 },
        allowDuplicates: false,
      }),
    ).toEqual({
      min_rows: "At least 10,000 rows",
      "required_column:city": "Present",
      "expected_type:id": "Decimal",
      missing_overall: "At most 5%",
      missing_per_column: "At most 2.5% in each column",
      "target_balance:label": "Ratio at most 1.5",
      duplicates: "None",
    });
  });

  it("still states the requirement when the column is missing", () => {
    expect(
      needs({
        requiredColumns: ["nope"],
        expectedTypes: [{ column: "ghost", type: "date" }],
        target: { column: "absent", maxImbalanceRatio: 3 },
      }),
    ).toEqual({
      "required_column:nope": "Present",
      "expected_type:ghost": "Date",
      "target_balance:absent": "Ratio at most 3",
    });
  });

  it("shows small limits exactly, not rounded", () => {
    expect(needs({ maxMissingPctOverall: 0.01 }).missing_overall).toBe("At most 0.01%");
    expect(needs({ maxMissingPctOverall: 0 }).missing_overall).toBe("At most 0%");
  });

  it("keeps column names with colons intact", () => {
    const p = profileCsv("a:b\n1\n2\n");
    expect(needs({ expectedTypes: [{ column: "a:b", type: "integer" }] }, p)).toEqual({
      "expected_type:a:b": "Integer",
    });
  });

  it("returns null for the file structure check, which the user did not ask for", () => {
    const ragged = profileCsv("a,b\n1\n2,3\n");
    const report = evaluate(ragged, { minRows: 1 }, NOW);
    const structure = report.checks.find((c) => c.id === "file_structure");
    expect(structure).toBeDefined();
    expect(requirementText(structure!, { minRows: 1 })).toBeNull();
  });
});
