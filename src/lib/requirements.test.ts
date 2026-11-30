import { describe, expect, it } from "vitest";
import { hasRequirements } from "@/lib/evaluate";
import { EMPTY_DRAFT, parseRequirements, type FieldError, type RequirementsDraft } from "@/lib/requirements";

const draft = (partial: Partial<RequirementsDraft>): RequirementsDraft => ({ ...EMPTY_DRAFT, ...partial });

function ok(partial: Partial<RequirementsDraft>) {
  const result = parseRequirements(draft(partial));
  if (!result.ok) throw new Error(`unexpected errors: ${JSON.stringify(result.errors)}`);
  return result.requirements;
}

function errors(partial: Partial<RequirementsDraft>) {
  const result = parseRequirements(draft(partial));
  if (result.ok) throw new Error("expected errors");
  return result.errors;
}

describe("parseRequirements: empty form", () => {
  it("gives no requirements", () => {
    const requirements = ok({});
    expect(requirements).toEqual({});
    expect(hasRequirements(requirements)).toBe(false);
  });

  it("treats whitespace-only fields as blank", () => {
    expect(ok({ minRows: "  ", maxMissingPctOverall: " ", requiredColumns: "\n  \n" })).toEqual({});
  });
});

describe("minimum rows", () => {
  it.each([
    ["0", 0],
    ["100", 100],
    [" 42 ", 42],
    ["+7", 7],
    ["007", 7],
  ])("accepts %j", (input, value) => {
    expect(ok({ minRows: input }).minRows).toBe(value);
  });

  it.each<[string, FieldError]>([
    ["1.5", { code: "not_whole_number" }],
    ["-3", { code: "below_min", min: 0 }],
    ["abc", { code: "not_a_number" }],
    ["1,000", { code: "not_a_number" }],
    ["1e3", { code: "not_a_number" }],
    ["99999999999999999999", { code: "above_max", max: Number.MAX_SAFE_INTEGER }],
  ])("rejects %j", (input, error) => {
    expect(errors({ minRows: input }).minRows).toEqual(error);
  });
});

describe("required columns", () => {
  it("takes one name per line, trimmed, without blanks or repeats", () => {
    expect(ok({ requiredColumns: " id \n\nname\r\nid\n  price  " }).requiredColumns).toEqual(["id", "name", "price"]);
  });

  it("keeps commas inside names", () => {
    expect(ok({ requiredColumns: "Smith, John" }).requiredColumns).toEqual(["Smith, John"]);
  });

  it("keeps names that differ only by case", () => {
    expect(ok({ requiredColumns: "Age\nage" }).requiredColumns).toEqual(["Age", "age"]);
  });
});

describe("expected types", () => {
  it("collects complete rows and ignores blank ones", () => {
    const requirements = ok({
      expectedTypes: [
        { column: " id ", type: "integer" },
        { column: "", type: "" },
        { column: "price", type: "float" },
      ],
    });
    expect(requirements.expectedTypes).toEqual([
      { column: "id", type: "integer" },
      { column: "price", type: "float" },
    ]);
  });

  it("needs a column when a type is chosen", () => {
    expect(errors({ expectedTypes: [{ column: " ", type: "date" }] })).toEqual({
      "expectedTypes.0.column": { code: "column_needed" },
    });
  });

  it("needs a type when a column is given", () => {
    expect(errors({ expectedTypes: [{ column: "id", type: "" }] })).toEqual({
      "expectedTypes.0.type": { code: "type_needed" },
    });
  });

  it("rejects a second expected type for the same column", () => {
    expect(
      errors({
        expectedTypes: [
          { column: "id", type: "integer" },
          { column: "id ", type: "text" },
        ],
      }),
    ).toEqual({ "expectedTypes.1.column": { code: "duplicate_column" } });
  });
});

describe("missing-value limits", () => {
  it.each([
    ["0", 0],
    ["100", 100],
    ["12.5", 12.5],
    ["5%", 5],
    [" 7.5 % ", 7.5],
    [".5", 0.5],
  ])("accepts %j", (input, value) => {
    expect(ok({ maxMissingPctOverall: input }).maxMissingPctOverall).toBe(value);
    expect(ok({ maxMissingPctPerColumn: input }).maxMissingPctPerColumn).toBe(value);
  });

  it.each<[string, FieldError]>([
    ["-1", { code: "below_min", min: 0 }],
    ["100.1", { code: "above_max", max: 100 }],
    ["12,5", { code: "not_a_number" }],
    ["ten", { code: "not_a_number" }],
    ["%", { code: "not_a_number" }],
  ])("rejects %j", (input, error) => {
    expect(errors({ maxMissingPctOverall: input }).maxMissingPctOverall).toEqual(error);
    expect(errors({ maxMissingPctPerColumn: input }).maxMissingPctPerColumn).toEqual(error);
  });
});

describe("target", () => {
  it("accepts a column and a ratio", () => {
    expect(ok({ targetColumn: " label ", maxImbalanceRatio: "3" }).target).toEqual({
      column: "label",
      maxImbalanceRatio: 3,
    });
  });

  it("accepts a ratio of exactly 1 and decimals", () => {
    expect(ok({ targetColumn: "y", maxImbalanceRatio: "1" }).target?.maxImbalanceRatio).toBe(1);
    expect(ok({ targetColumn: "y", maxImbalanceRatio: "1.5" }).target?.maxImbalanceRatio).toBe(1.5);
  });

  it("needs a ratio when a column is given", () => {
    expect(errors({ targetColumn: "label" })).toEqual({ maxImbalanceRatio: { code: "ratio_needed" } });
  });

  it("needs a column when a ratio is given", () => {
    expect(errors({ maxImbalanceRatio: "2" })).toEqual({ targetColumn: { code: "column_needed" } });
  });

  it.each<[string, FieldError]>([
    ["0.5", { code: "below_min", min: 1 }],
    ["0", { code: "below_min", min: 1 }],
    ["two", { code: "not_a_number" }],
  ])("rejects ratio %j", (input, error) => {
    expect(errors({ targetColumn: "y", maxImbalanceRatio: input }).maxImbalanceRatio).toEqual(error);
  });
});

describe("duplicates", () => {
  it("is not checked when any duplicates are allowed", () => {
    expect(ok({ duplicates: "any" }).allowDuplicates).toBeUndefined();
  });

  it("fails duplicates when none are allowed", () => {
    expect(ok({ duplicates: "none" }).allowDuplicates).toBe(false);
  });
});

describe("combined", () => {
  it("returns every field error at once", () => {
    expect(Object.keys(errors({ minRows: "x", maxMissingPctOverall: "200", targetColumn: "y" })).sort()).toEqual([
      "maxImbalanceRatio",
      "maxMissingPctOverall",
      "minRows",
    ]);
  });

  it("parses a full form", () => {
    expect(
      ok({
        minRows: "1000",
        requiredColumns: "id\nlabel",
        expectedTypes: [{ column: "id", type: "integer" }],
        maxMissingPctOverall: "5",
        maxMissingPctPerColumn: "20",
        targetColumn: "label",
        maxImbalanceRatio: "4",
        duplicates: "none",
      }),
    ).toEqual({
      minRows: 1000,
      requiredColumns: ["id", "label"],
      expectedTypes: [{ column: "id", type: "integer" }],
      maxMissingPctOverall: 5,
      maxMissingPctPerColumn: 20,
      target: { column: "label", maxImbalanceRatio: 4 },
      allowDuplicates: false,
    });
  });

  it("does not modify the draft", () => {
    const d = draft({ requiredColumns: " a ", expectedTypes: [{ column: " b ", type: "text" }] });
    const copy = structuredClone(d);
    parseRequirements(d);
    expect(d).toEqual(copy);
  });
});
