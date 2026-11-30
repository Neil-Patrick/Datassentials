import { describe, expect, it } from "vitest";
import {
  countByStatus,
  evaluate,
  hasRequirements,
  REQUIREMENT_LABELS,
  resolveColumn,
  uncheckedRequirements,
  verdictOf,
} from "@/lib/evaluate";
import { parseDelimited } from "@/lib/parse/delimited";
import { profileTable } from "@/lib/profile";
import type { CheckResult, DatasetProfile, Requirements } from "@/lib/types";

const NOW = "2026-11-30T12:00:00.000Z";

function profileCsv(text: string): DatasetProfile {
  const { table, issues, delimiter } = parseDelimited(text, { format: "csv" });
  return profileTable(table, { fileName: "t.csv", format: "csv", sizeBytes: text.length, delimiter }, issues);
}

/** 10 rows: id, label (6 yes / 4 no), score (2 missing), city (all present). */
const BASE = profileCsv(
  [
    "id,label,score,city",
    "1,yes,1.5,Paris",
    "2,yes,2,Rome",
    "3,no,,Oslo",
    "4,yes,3,Paris",
    "5,no,4,Rome",
    "6,yes,,Oslo",
    "7,no,5,Paris",
    "8,yes,6,Rome",
    "9,no,7,Oslo",
    "10,yes,8,Paris",
  ].join("\n"),
);

function run(requirements: Requirements, profile = BASE) {
  return evaluate(profile, requirements, NOW);
}

function only(requirements: Requirements, profile = BASE): CheckResult {
  const { checks } = run(requirements, profile);
  expect(checks).toHaveLength(1);
  return checks[0];
}

describe("hasRequirements", () => {
  it("is false for an empty object and for allowing duplicates", () => {
    expect(hasRequirements({})).toBe(false);
    expect(hasRequirements({ requiredColumns: [], expectedTypes: [] })).toBe(false);
    expect(hasRequirements({ allowDuplicates: true })).toBe(false);
  });

  it.each<Requirements>([
    { minRows: 0 },
    { requiredColumns: ["a"] },
    { expectedTypes: [{ column: "a", type: "integer" }] },
    { maxMissingPctOverall: 0 },
    { maxMissingPctPerColumn: 0 },
    { target: { column: "a", maxImbalanceRatio: 1 } },
    { allowDuplicates: false },
  ])("is true for %j", (requirements) => {
    expect(hasRequirements(requirements)).toBe(true);
  });
});

describe("uncheckedRequirements", () => {
  it("lists everything for an empty object, in check order", () => {
    expect(uncheckedRequirements({})).toEqual([
      "minRows",
      "requiredColumns",
      "expectedTypes",
      "maxMissingPctOverall",
      "maxMissingPctPerColumn",
      "target",
      "duplicates",
    ]);
  });

  it("omits requirements that are set", () => {
    expect(
      uncheckedRequirements({ minRows: 1, requiredColumns: ["a"], target: { column: "y", maxImbalanceRatio: 2 } }),
    ).toEqual(["expectedTypes", "maxMissingPctOverall", "maxMissingPctPerColumn", "duplicates"]);
  });

  it("counts allowed duplicates and empty lists as unchecked", () => {
    const unchecked = uncheckedRequirements({ allowDuplicates: true, requiredColumns: [], expectedTypes: [] });
    expect(unchecked).toContain("duplicates");
    expect(unchecked).toContain("requiredColumns");
    expect(unchecked).toContain("expectedTypes");
  });

  it("has a label for every key", () => {
    for (const key of uncheckedRequirements({})) expect(REQUIREMENT_LABELS[key]).toBeTruthy();
  });
});

describe("countByStatus", () => {
  it("counts each status", () => {
    const c = (status: CheckResult["status"]): CheckResult => ({ id: "", label: "", reason: "", status });
    expect(countByStatus([c("pass"), c("fail"), c("pass"), c("warn")])).toEqual({ pass: 2, warn: 1, fail: 1 });
    expect(countByStatus([])).toEqual({ pass: 0, warn: 0, fail: 0 });
  });
});

describe("evaluate: report shape", () => {
  it("echoes requirements, summary, and the given timestamp", () => {
    const req: Requirements = { minRows: 5 };
    const report = run(req);
    expect(report.requirements).toBe(req);
    expect(report.generatedAt).toBe(NOW);
    expect(report.profileSummary).toEqual({ source: BASE.source, rowCount: 10, columnCount: 4 });
  });

  it("is deterministic", () => {
    const req: Requirements = { minRows: 5, requiredColumns: ["id", "nope"], maxMissingPctPerColumn: 10 };
    expect(run(req)).toEqual(run(req));
  });

  it("checks nothing for unset requirements", () => {
    expect(run({}).checks).toEqual([]);
    expect(run({}).verdict).toBe("fits");
  });

  it("orders checks consistently", () => {
    const ids = run({
      allowDuplicates: false,
      target: { column: "label", maxImbalanceRatio: 5 },
      maxMissingPctPerColumn: 50,
      maxMissingPctOverall: 50,
      expectedTypes: [{ column: "id", type: "integer" }],
      requiredColumns: ["id"],
      minRows: 1,
    }).checks.map((c) => c.id);
    expect(ids).toEqual([
      "min_rows",
      "required_column:id",
      "expected_type:id",
      "missing_overall",
      "missing_per_column",
      "target_balance:label",
      "duplicates",
    ]);
  });
});

describe("verdictOf", () => {
  const c = (status: CheckResult["status"]): CheckResult => ({ id: status, label: "", reason: "", status });
  it.each([
    [[], "fits"],
    [[c("pass"), c("pass")], "fits"],
    [[c("pass"), c("warn")], "fits_with_warnings"],
    [[c("warn"), c("fail"), c("pass")], "does_not_fit"],
  ] as const)("%j gives %s", (checks, verdict) => {
    expect(verdictOf(checks)).toBe(verdict);
  });
});

describe("minimum rows", () => {
  it("passes at and above the minimum", () => {
    expect(only({ minRows: 10 })).toMatchObject({ status: "pass", actual: 10, expected: 10 });
    expect(only({ minRows: 0 }).status).toBe("pass");
  });

  it("fails below the minimum", () => {
    const check = only({ minRows: 11 });
    expect(check).toMatchObject({ status: "fail", actual: 10, expected: 11 });
    expect(check.reason).toContain("below the minimum of 11");
  });
});

describe("required columns", () => {
  it("passes for an exact name", () => {
    expect(only({ requiredColumns: ["city"] })).toMatchObject({ status: "pass", id: "required_column:city" });
  });

  it("trims the requested name", () => {
    expect(only({ requiredColumns: ["  city "] }).status).toBe("pass");
  });

  it("warns when only the case differs", () => {
    const check = only({ requiredColumns: ["City"] });
    expect(check.status).toBe("warn");
    expect(check.reason).toContain('"city"');
  });

  it("fails when absent", () => {
    expect(only({ requiredColumns: ["country"] })).toMatchObject({ status: "fail" });
  });

  it("fails when several columns match ignoring case", () => {
    const p = profileCsv("Age,AGE\n1,2");
    const check = only({ requiredColumns: ["age"] }, p);
    expect(check.status).toBe("fail");
    expect(check.reason).toContain("Age, AGE");
  });

  it("gives one check per column", () => {
    const statuses = run({ requiredColumns: ["id", "nope", "CITY"] }).checks.map((c) => c.status);
    expect(statuses).toEqual(["pass", "fail", "warn"]);
  });
});

describe("expected types", () => {
  it("passes an exact type match", () => {
    expect(only({ expectedTypes: [{ column: "id", type: "integer" }] })).toMatchObject({
      status: "pass",
      actual: "Integer",
      expected: "Integer",
    });
  });

  it("accepts Integer when Decimal is expected", () => {
    expect(only({ expectedTypes: [{ column: "id", type: "float" }] }).status).toBe("pass");
  });

  it("accepts Categorical when Text is expected", () => {
    // city: 3 distinct of 10 values -> Categorical. (label is yes/no -> Boolean.)
    expect(only({ expectedTypes: [{ column: "city", type: "text" }] }).status).toBe("pass");
  });

  it("warns when Categorical is expected but the column is Text", () => {
    const p = profileCsv(`name\n${Array.from({ length: 10 }, (_, i) => `n${i}`).join("\n")}`);
    const check = only({ expectedTypes: [{ column: "name", type: "categorical" }] }, p);
    expect(check.status).toBe("warn");
    expect(check.reason).toContain("many distinct values (10)");
  });

  it("fails a mismatched type", () => {
    const check = only({ expectedTypes: [{ column: "city", type: "integer" }] });
    expect(check).toMatchObject({ status: "fail", actual: "Categorical", expected: "Integer" });
  });

  it("does not accept Decimal when Integer is expected", () => {
    expect(only({ expectedTypes: [{ column: "score", type: "integer" }] }).status).toBe("fail");
  });

  it("fails mixed and empty columns", () => {
    const p = profileCsv("m,e\n1,\nabc,\n2024-01-01,\ntrue,");
    expect(only({ expectedTypes: [{ column: "m", type: "integer" }] }, p).status).toBe("fail");
    expect(only({ expectedTypes: [{ column: "e", type: "text" }] }, p).status).toBe("fail");
  });

  it("warns when the type matches but some values don't fit", () => {
    const values = [...Array.from({ length: 96 }, (_, i) => String(i)), "x", "y", "z", "?"];
    const p = profileCsv(`n\n${values.join("\n")}`);
    const check = only({ expectedTypes: [{ column: "n", type: "integer" }] }, p);
    expect(check.status).toBe("warn");
    expect(check.reason).toContain("4 values don't fit");
  });

  it("warns on a case-insensitive match that otherwise passes", () => {
    const check = only({ expectedTypes: [{ column: "ID", type: "integer" }] });
    expect(check.status).toBe("warn");
    expect(check.reason).toContain('Matched "id"');
  });

  it("fails when the column is missing", () => {
    expect(only({ expectedTypes: [{ column: "nope", type: "integer" }] }).status).toBe("fail");
  });
});

describe("missing values", () => {
  // BASE: 2 missing cells of 40 = 5%; score column 2 of 10 = 20%.
  it("passes overall at the limit and fails above it", () => {
    expect(only({ maxMissingPctOverall: 5 })).toMatchObject({ status: "pass", actual: 5 });
    expect(only({ maxMissingPctOverall: 4.9 }).status).toBe("fail");
  });

  it("passes per column when every column is within the limit", () => {
    expect(only({ maxMissingPctPerColumn: 20 })).toMatchObject({ status: "pass", actual: 0 });
  });

  it("fails per column and lists the offending columns", () => {
    const check = only({ maxMissingPctPerColumn: 10 });
    expect(check).toMatchObject({ status: "fail", actual: 1 });
    expect(check.reason).toContain("score (20.0%)");
  });

  it("lists at most 5 columns and counts the rest", () => {
    const header = Array.from({ length: 8 }, (_, i) => `c${i}`).join(",");
    const p = profileCsv(`${header}\n${",".repeat(7)}\n${"1,".repeat(7)}1`);
    const check = only({ maxMissingPctPerColumn: 0 }, p);
    expect(check.actual).toBe(8);
    expect(check.reason).toContain("and 3 more");
  });

  it("passes a 0% limit with no missing values", () => {
    const p = profileCsv("a\n1\n2");
    const { checks, verdict } = run({ maxMissingPctOverall: 0, maxMissingPctPerColumn: 0 }, p);
    expect(checks.map((c) => c.status)).toEqual(["pass", "pass"]);
    expect(verdict).toBe("fits");
  });
});

describe("target class balance", () => {
  // label: 6 yes / 4 no -> ratio 1.5.
  it("passes within the ratio", () => {
    const check = only({ target: { column: "label", maxImbalanceRatio: 1.5 } });
    expect(check).toMatchObject({ status: "pass", actual: 1.5, expected: 1.5 });
    expect(check.reason).toContain("ratio 1.5");
  });

  it("fails over the ratio", () => {
    expect(only({ target: { column: "label", maxImbalanceRatio: 1.4 } }).status).toBe("fail");
  });

  it("works for integer class labels", () => {
    const p = profileCsv("y\n0\n0\n0\n1");
    expect(only({ target: { column: "y", maxImbalanceRatio: 3 } }, p)).toMatchObject({ status: "pass", actual: 3 });
  });

  it("uses the least common class, not just the top values", () => {
    const rows = [...Array(10).fill("a"), ...Array(5).fill("b"), ...Array(4).fill("c"), "d", "e", "f", "g"];
    const p = profileCsv(`y\n${rows.join("\n")}`);
    expect(only({ target: { column: "y", maxImbalanceRatio: 100 } }, p).actual).toBe(10);
  });

  it("warns when some rows have no target value", () => {
    // A second column keeps the blank target cell from being a skipped empty line.
    const p = profileCsv("y,x\n0,a\n1,b\n,c\n1,d\n0,e");
    const check = only({ target: { column: "y", maxImbalanceRatio: 2 } }, p);
    expect(check.status).toBe("warn");
    expect(check.reason).toContain("1 row has no target value");
  });

  it("fails with a single class", () => {
    const p = profileCsv("y\na\na");
    expect(only({ target: { column: "y", maxImbalanceRatio: 10 } }, p).reason).toContain("only one class");
  });

  it("fails with more than 50 classes", () => {
    const p = profileCsv(`y\n${Array.from({ length: 60 }, (_, i) => `c${i}`).join("\n")}`);
    const check = only({ target: { column: "y", maxImbalanceRatio: 10 } }, p);
    expect(check.status).toBe("fail");
    expect(check.reason).toContain("60 distinct values");
  });

  it("fails with no values", () => {
    const p = profileCsv("y,x\n,1\n,2");
    expect(only({ target: { column: "y", maxImbalanceRatio: 10 } }, p).reason).toContain("no values");
  });

  it("fails when the column is missing", () => {
    expect(only({ target: { column: "nope", maxImbalanceRatio: 2 } }).status).toBe("fail");
  });
});

describe("duplicates", () => {
  it("passes with no duplicates when duplicates are not allowed", () => {
    expect(only({ allowDuplicates: false })).toMatchObject({ status: "pass", actual: 0 });
  });

  it("fails with duplicates when they are not allowed", () => {
    const p = profileCsv("a\n1\n1\n1");
    const check = only({ allowDuplicates: false }, p);
    expect(check).toMatchObject({ status: "fail", actual: 2 });
    expect(check.reason).toContain("2 rows repeat");
  });

  it("is not checked when duplicates are allowed", () => {
    expect(run({ allowDuplicates: true }, profileCsv("a\n1\n1")).checks).toEqual([]);
  });
});

describe("file structure", () => {
  it("adds one warn when the file has parse issues", () => {
    const p = profileCsv("a,a,\n1\n1,2,3,4");
    const { checks, verdict } = run({ minRows: 1 }, p);
    expect(checks.map((c) => [c.id, c.status])).toEqual([
      ["min_rows", "pass"],
      ["file_structure", "warn"],
    ]);
    expect(verdict).toBe("fits_with_warnings");
  });

  it("is absent for a clean file", () => {
    expect(run({ minRows: 1 }).checks.map((c) => c.id)).toEqual(["min_rows"]);
  });
});

describe("resolveColumn", () => {
  it("prefers an exact match over a case-insensitive one", () => {
    const p = profileCsv("Age,age\n1,2");
    expect(resolveColumn(p, "age")).toMatchObject({ kind: "exact", column: { name: "age" } });
  });
});

describe("privacy", () => {
  it("never puts cell values in reasons", () => {
    const p = profileCsv("secret,y\nSECRET_SENTINEL,a\nSECRET_SENTINEL,b\nother,a");
    const report = run({
      minRows: 100,
      requiredColumns: ["secret"],
      expectedTypes: [{ column: "secret", type: "integer" }],
      maxMissingPctOverall: 0,
      maxMissingPctPerColumn: 0,
      target: { column: "y", maxImbalanceRatio: 1 },
      allowDuplicates: false,
    }, p);
    for (const check of report.checks) expect(check.reason).not.toContain("SECRET_SENTINEL");
  });
});
