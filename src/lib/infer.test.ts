import { describe, expect, it } from "vitest";
import { classifyValue, conformsTo, emptyKindCounts, inferColumnType } from "@/lib/infer";
import type { Cell, ColumnType, ValueKind } from "@/lib/types";

describe("classifyValue", () => {
  it.each<[Exclude<Cell, null>, ValueKind]>([
    // integers
    ["0", "integer"],
    ["-12", "integer"],
    ["+7", "integer"],
    ["007", "integer"],
    [" 42 ", "integer"],
    [5, "integer"],
    [-0, "integer"],
    // floats
    ["3.14", "float"],
    ["-.5", "float"],
    ["2.", "float"],
    ["1e10", "float"],
    ["1E-3", "float"],
    ["+6.02e23", "float"],
    [5.5, "float"],
    // booleans
    ["true", "boolean"],
    ["FALSE", "boolean"],
    ["Yes", "boolean"],
    ["no", "boolean"],
    [true, "boolean"],
    [false, "boolean"],
    // dates
    ["2024-01-31", "date"],
    ["2024-01-31T10:20:30Z", "date"],
    // strings
    ["1,000", "string"],
    ["$5", "string"],
    ["0x1F", "string"],
    ["Infinity", "string"],
    ["-Infinity", "string"],
    ["1.2.3", "string"],
    ["1_000", "string"],
    ["1e999", "string"],
    ["9".repeat(400), "string"],
    ["t", "string"],
    ["y", "string"],
    ["2024-02-30", "string"],
    ["01/02/2024", "string"],
    ["hello", "string"],
    ["東京", "string"],
  ])("classifies %j as %s", (value, kind) => {
    expect(classifyValue(value)).toBe(kind);
  });

  it("does not treat 0 and 1 as booleans", () => {
    expect(classifyValue("1")).toBe("integer");
    expect(classifyValue("0")).toBe("integer");
  });
});

function counts(partial: Partial<Record<ValueKind, number>>): Record<ValueKind, number> {
  return { ...emptyKindCounts(), ...partial };
}

describe("inferColumnType", () => {
  it("returns empty when every value is missing", () => {
    expect(inferColumnType(counts({}), 0)).toEqual({ type: "empty", conformingCount: 0 });
  });

  it("returns integer for all integers (including 0/1 columns)", () => {
    expect(inferColumnType(counts({ integer: 100 }), 2)).toEqual({
      type: "integer",
      conformingCount: 100,
    });
  });

  it("returns float when integers and floats mix", () => {
    expect(inferColumnType(counts({ integer: 60, float: 40 }), 100)).toEqual({
      type: "float",
      conformingCount: 100,
    });
  });

  it("returns float even when only a few floats are mixed into integers", () => {
    expect(inferColumnType(counts({ integer: 96, float: 4 }), 100).type).toBe("float");
  });

  it("tolerates up to 5% non-conforming values", () => {
    expect(inferColumnType(counts({ integer: 96, string: 4 }), 100)).toEqual({
      type: "integer",
      conformingCount: 96,
    });
  });

  it.each([
    [95, 100],
    [19, 20],
    [190, 200],
    [57, 60],
  ])("accepts exactly 95%% (%i of %i)", (matching, total) => {
    const result = inferColumnType(counts({ integer: matching, string: total - matching }), total);
    expect(result.type).toBe("integer");
  });

  it("returns mixed just below the threshold (94%)", () => {
    expect(inferColumnType(counts({ integer: 94, string: 6 }), 100)).toEqual({
      type: "mixed",
      conformingCount: 100,
    });
  });

  it("returns mixed for half numbers, half words", () => {
    expect(inferColumnType(counts({ integer: 50, string: 50 }), 60).type).toBe("mixed");
  });

  it("returns mixed when no kind dominates even if numbers and dates add up", () => {
    expect(inferColumnType(counts({ integer: 50, date: 50 }), 100).type).toBe("mixed");
  });

  it("returns boolean for boolean values", () => {
    expect(inferColumnType(counts({ boolean: 98, string: 2 }), 3)).toEqual({
      type: "boolean",
      conformingCount: 98,
    });
  });

  it("returns date when at least 95% are valid dates", () => {
    expect(inferColumnType(counts({ date: 99, string: 1 }), 100)).toEqual({
      type: "date",
      conformingCount: 99,
    });
  });

  it("treats mostly-word columns with a few numbers as string columns", () => {
    expect(inferColumnType(counts({ string: 97, integer: 3 }), 5).type).toBe("categorical");
  });

  describe("categorical vs text", () => {
    it("is categorical with few distinct values", () => {
      expect(inferColumnType(counts({ string: 100 }), 3).type).toBe("categorical");
    });

    it("is categorical at the boundaries (50 distinct, ratio 0.5)", () => {
      expect(inferColumnType(counts({ string: 100 }), 50).type).toBe("categorical");
    });

    it("is text just past the distinct cap", () => {
      expect(inferColumnType(counts({ string: 1000 }), 51).type).toBe("text");
    });

    it("is text past the distinct ratio", () => {
      expect(inferColumnType(counts({ string: 10 }), 6).type).toBe("text");
    });

    it("is text when every value is distinct", () => {
      expect(inferColumnType(counts({ string: 10 }), 10).type).toBe("text");
    });

    it("is text with 60 distinct values over 1000 rows", () => {
      expect(inferColumnType(counts({ string: 1000 }), 60).type).toBe("text");
    });
  });
});

describe("conformsTo", () => {
  it.each<[ValueKind, ColumnType, boolean]>([
    ["integer", "integer", true],
    ["float", "integer", false],
    ["integer", "float", true],
    ["float", "float", true],
    ["string", "float", false],
    ["boolean", "boolean", true],
    ["integer", "boolean", false],
    ["date", "date", true],
    ["string", "date", false],
    ["string", "categorical", true],
    ["integer", "categorical", false],
    ["string", "text", true],
    ["date", "mixed", true],
    ["string", "empty", false],
  ])("%s values conform to %s: %s", (kind, type, expected) => {
    expect(conformsTo(kind, type)).toBe(expected);
  });
});
