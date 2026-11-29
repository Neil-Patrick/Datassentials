import { describe, expect, it } from "vitest";
import { AnalysisError, type AnalysisErrorCode } from "@/lib/errors";
import { parseJsonRecords } from "@/lib/parse/json";

function errorOf(text: string): AnalysisError {
  try {
    parseJsonRecords(text);
  } catch (error) {
    if (error instanceof AnalysisError) return error;
    throw error;
  }
  throw new Error("expected parseJsonRecords to throw");
}

describe("parseJsonRecords: valid input", () => {
  it("builds columns from keys and keeps JSON types", () => {
    const { table, issues } = parseJsonRecords(
      '[{"id": 1, "name": "Ada", "active": true, "score": 9.5, "note": null}]',
    );
    expect(table.columns.map((c) => c.name)).toEqual(["id", "name", "active", "score", "note"]);
    expect(table.rows).toEqual([[1, "Ada", true, 9.5, null]]);
    expect(issues).toEqual([]);
  });

  it("unions keys in first-seen order and treats absent keys as missing", () => {
    const { table } = parseJsonRecords('[{"a": 1, "b": 2}, {"c": 3, "a": 4}, {"b": 5}]');
    expect(table.columns.map((c) => c.name)).toEqual(["a", "b", "c"]);
    expect(table.rows).toEqual([
      [1, 2, null],
      [4, null, 3],
      [null, 5, null],
    ]);
  });

  it("keeps strings as strings, including ones that look like numbers", () => {
    expect(parseJsonRecords('[{"zip": "007"}]').table.rows).toEqual([["007"]]);
  });

  it("keeps nested objects and arrays as JSON text and reports them", () => {
    const { table, issues } = parseJsonRecords(
      '[{"tags": ["a", "b"], "meta": {"x": 1}}, {"tags": [], "meta": null}]',
    );
    expect(table.rows).toEqual([
      ['["a","b"]', '{"x":1}'],
      ["[]", null],
    ]);
    expect(issues).toEqual([expect.objectContaining({ code: "nested_values", count: 3 })]);
    expect(issues[0].message).toContain("2 columns");
  });

  it("accepts a UTF-8 BOM and surrounding whitespace", () => {
    expect(parseJsonRecords('﻿\n  [{"a": 1}]  \n').table.rows).toEqual([[1]]);
  });

  it("handles objects with no keys", () => {
    const { table } = parseJsonRecords('[{}, {"a": 1}]');
    expect(table.columns.map((c) => c.name)).toEqual(["a"]);
    expect(table.rows).toEqual([[null], [1]]);
  });

  it("names an empty-string key column_N", () => {
    const { table, issues } = parseJsonRecords('[{"": 1, "b": 2}]');
    expect(table.columns.map((c) => c.name)).toEqual(["column_1", "b"]);
    expect(table.columns[0].originalName).toBe("");
    expect(issues.map((i) => i.code)).toEqual(["blank_header"]);
  });

  it("suffixes keys that are equal after trimming", () => {
    const { table } = parseJsonRecords('[{"a": 1, " a": 2}]');
    expect(table.columns.map((c) => c.name)).toEqual(["a", "a_2"]);
    expect(table.rows).toEqual([[1, 2]]);
  });

  it("treats a __proto__ key as an ordinary column", () => {
    const { table } = parseJsonRecords('[{"__proto__": "x", "a": 1}, {"a": 2}]');
    expect(table.columns.map((c) => c.name)).toEqual(["__proto__", "a"]);
    expect(table.rows).toEqual([
      ["x", 1],
      [null, 2],
    ]);
  });

  it("keeps Unicode keys and values", () => {
    const { table } = parseJsonRecords('[{"名前": "東京", "emoji": "😀"}]');
    expect(table.columns.map((c) => c.name)).toEqual(["名前", "emoji"]);
    expect(table.rows).toEqual([["東京", "😀"]]);
  });

  it("handles many columns", () => {
    const record = Object.fromEntries(Array.from({ length: 2000 }, (_, i) => [`c${i}`, i]));
    const { table } = parseJsonRecords(JSON.stringify([record, record]));
    expect(table.columns).toHaveLength(2000);
    expect(table.rows[1][1999]).toBe(1999);
  });
});

describe("parseJsonRecords: errors", () => {
  it.each<[string, string, AnalysisErrorCode]>([
    ["empty file", "", "empty_file"],
    ["whitespace only", "  \n ", "empty_file"],
    ["empty array", "[]", "empty_file"],
    ["invalid JSON", '[{"a": 1},', "invalid_json"],
    ["NDJSON", '{"a": 1}\n{"a": 2}', "invalid_json"],
    ["top-level object", '{"a": 1}', "not_array_of_objects"],
    ["top-level string", '"hello"', "not_array_of_objects"],
    ["top-level null", "null", "not_array_of_objects"],
    ["array of numbers", "[1, 2, 3]", "not_array_of_objects"],
    ["array of arrays", "[[1, 2], [3, 4]]", "not_array_of_objects"],
  ])("rejects %s", (_label, text, code) => {
    expect(errorOf(text).code).toBe(code);
  });

  it("names the first item that is not an object", () => {
    expect(errorOf('[{"a": 1}, {"a": 2}, null]').message).toContain("Item 3");
  });

  it("never includes file content in the invalid JSON message", () => {
    const error = errorOf('[{"a": SECRET_SENTINEL_VALUE}]');
    expect(error.code).toBe("invalid_json");
    expect(error.message).not.toContain("SECRET");
  });

  it("never includes file content in the not-an-object message", () => {
    expect(errorOf('[{"a": 1}, "SECRET_SENTINEL_VALUE"]').message).not.toContain("SECRET");
  });
});
