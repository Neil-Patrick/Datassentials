import { describe, expect, it } from "vitest";
import {
  BUILDER_TYPES,
  buildQuery,
  canAggregate,
  columnsByRole,
  missingNeed,
  resolveDraft,
  type BuilderDraft,
} from "./chartBuilder";
import { PARTS_LIMIT } from "./charts";
import type { ColumnType } from "./types";

const col = (name: string, type: ColumnType, uniqueCount = 3, nonMissingCount = 10) => ({
  name,
  type,
  uniqueCount,
  nonMissingCount,
});

const cols = columnsByRole([
  col("id", "integer"),
  col("price", "float"),
  col("plan", "categorical"),
  col("active", "boolean"),
  col("signup", "date"),
  col("notes", "text"),
  col("odd", "mixed"),
]);

const draft = (over: Partial<BuilderDraft>): BuilderDraft => ({
  type: "bar",
  first: "",
  second: "",
  aggregate: "count",
  value: "",
  unit: "auto",
  ...over,
});

describe("columnsByRole", () => {
  it("sorts columns by role and leaves out text and mixed", () => {
    expect(cols).toEqual({ number: ["id", "price"], category: ["plan", "active"], date: ["signup"] });
  });

  it("puts ID-like integer columns last among numbers", () => {
    const withId = columnsByRole([col("customer_id", "integer", 100, 100), col("age", "integer", 40, 100), col("fee", "float")]);
    expect(withId.number).toEqual(["age", "fee", "customer_id"]);
  });
});

describe("missingNeed", () => {
  it("allows every type when the columns are there", () => {
    for (const type of BUILDER_TYPES) expect(missingNeed(type, cols)).toBeNull();
  });

  it("names what each type needs", () => {
    const one = { number: ["a"], category: ["b"], date: [] };
    expect(missingNeed("scatter", one)).toBe("twoNumbers");
    expect(missingNeed("pivot", one)).toBe("twoCategories");
    expect(missingNeed("line", one)).toBe("date");
    const none = { number: [], category: [], date: [] };
    expect(missingNeed("histogram", none)).toBe("number");
    expect(missingNeed("pie", none)).toBe("category");
  });
});

describe("resolveDraft", () => {
  it("fills empty fields with the first fitting column", () => {
    expect(resolveDraft(draft({ type: "histogram" }), cols).first).toBe("id");
    expect(resolveDraft(draft({ type: "line" }), cols).first).toBe("signup");
  });

  it("defaults two-column charts to two different columns", () => {
    const r = resolveDraft(draft({ type: "scatter" }), cols);
    expect([r.first, r.second]).toEqual(["id", "price"]);
    const p = resolveDraft(draft({ type: "pivot" }), cols);
    expect([p.first, p.second]).toEqual(["plan", "active"]);
  });

  it("replaces a pick that doesn't fit the new type", () => {
    // "price" was picked for a histogram, then the type became a pie.
    expect(resolveDraft(draft({ type: "pie", first: "price" }), cols).first).toBe("plan");
  });

  it("keeps picks that still fit", () => {
    expect(resolveDraft(draft({ type: "pie", first: "active" }), cols).first).toBe("active");
  });

  it("picks a value column for totals and averages, and falls back to counts without numbers", () => {
    expect(resolveDraft(draft({ aggregate: "mean" }), cols).value).toBe("id");
    const noNumbers = { number: [], category: ["plan"], date: [] };
    expect(canAggregate("bar", noNumbers)).toBe(false);
    expect(resolveDraft(draft({ aggregate: "mean" }), noNumbers).aggregate).toBe("count");
    expect(canAggregate("pie", cols)).toBe(false);
  });

  it("leaves a field empty when nothing fits", () => {
    expect(resolveDraft(draft({ type: "line" }), { number: [], category: [], date: [] }).first).toBe("");
  });
});

describe("buildQuery", () => {
  const build = (d: Partial<BuilderDraft>) => buildQuery(resolveDraft(draft(d), cols));

  it("makes a categories bar for counts and a groups bar for totals or averages", () => {
    expect(build({ type: "bar" })).toEqual({ ok: true, form: "bar", query: { kind: "categories", column: "plan" } });
    expect(build({ type: "bar", aggregate: "sum", value: "price" })).toEqual({
      ok: true,
      form: "bar",
      query: { kind: "groups", group: "plan", aggregate: "sum", value: "price" },
    });
  });

  it("limits part-to-whole charts to PARTS_LIMIT parts", () => {
    expect(build({ type: "pie" })).toEqual({
      ok: true,
      form: "pie",
      query: { kind: "categories", column: "plan", limit: PARTS_LIMIT },
    });
    expect(build({ type: "parts" })).toMatchObject({ form: "parts" });
  });

  it("makes histogram, line, scatter and pivot queries", () => {
    expect(build({ type: "histogram", first: "price" })).toMatchObject({ query: { kind: "histogram", column: "price" } });
    expect(build({ type: "line", unit: "month" })).toMatchObject({
      query: { kind: "timeSeries", date: "signup", unit: "month", aggregate: "count" },
    });
    expect(build({ type: "line", aggregate: "mean", value: "price" })).toMatchObject({
      query: { kind: "timeSeries", aggregate: "mean", value: "price" },
    });
    expect(build({ type: "scatter" })).toMatchObject({ form: "scatter", query: { kind: "scatter", x: "id", y: "price" } });
    expect(build({ type: "pivot" })).toMatchObject({ form: "pivot", query: { kind: "crosstab", rows: "plan", columns: "active" } });
  });

  it("refuses the same column twice", () => {
    expect(build({ type: "scatter", first: "price", second: "price" })).toEqual({ ok: false, error: "sameColumns" });
    expect(build({ type: "pivot", first: "plan", second: "plan" })).toEqual({ ok: false, error: "sameColumns" });
  });
});
