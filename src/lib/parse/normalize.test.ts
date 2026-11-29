import { describe, expect, it } from "vitest";
import { buildHeaders, normalizeDelimitedRows } from "@/lib/parse/normalize";

const names = (headers: string[]) => buildHeaders(headers).columns.map((c) => c.name);

describe("buildHeaders", () => {
  it("keeps clean headers and records position and original name", () => {
    expect(buildHeaders(["id", "name"])).toEqual({
      columns: [
        { name: "id", originalName: "id", index: 0 },
        { name: "name", originalName: "name", index: 1 },
      ],
      issues: [],
    });
  });

  it("trims names but keeps the original", () => {
    const [col] = buildHeaders(["  price "]).columns;
    expect(col).toEqual({ name: "price", originalName: "  price ", index: 0 });
  });

  it("names blank headers column_N by 1-based position", () => {
    const { columns, issues } = buildHeaders(["id", "", "  ", "name"]);
    expect(columns.map((c) => c.name)).toEqual(["id", "column_2", "column_3", "name"]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ code: "blank_header", count: 2 });
  });

  it("suffixes duplicates and keeps the first occurrence", () => {
    const { columns, issues } = buildHeaders(["a", "b", "a", "a"]);
    expect(columns.map((c) => c.name)).toEqual(["a", "b", "a_2", "a_3"]);
    expect(issues).toEqual([expect.objectContaining({ code: "duplicate_header", count: 2 })]);
  });

  it("treats headers that differ only by surrounding spaces as duplicates", () => {
    expect(names(["a", " a "])).toEqual(["a", "a_2"]);
  });

  it("treats headers as case-sensitive", () => {
    expect(names(["Name", "name"])).toEqual(["Name", "name"]);
  });

  it("never collides with a header that is really in the file", () => {
    expect(names(["a", "a", "a_2"])).toEqual(["a", "a_3", "a_2"]);
    expect(names(["", "column_1"])).toEqual(["column_1_2", "column_1"]);
  });

  it("produces unique names for any input", () => {
    const result = names(["x", "", "x", "x_2", "", "column_2", "x"]);
    expect(new Set(result).size).toBe(result.length);
  });

  it("keeps Unicode headers", () => {
    expect(names(["名前", "café", "😀", "שם"])).toEqual(["名前", "café", "😀", "שם"]);
  });

  it("reports both blank and duplicate headers", () => {
    const codes = buildHeaders(["a", "a", ""]).issues.map((i) => i.code);
    expect(codes).toEqual(["blank_header", "duplicate_header"]);
  });
});

describe("normalizeDelimitedRows", () => {
  it("builds a table from a header and data rows", () => {
    const { table, issues } = normalizeDelimitedRows([
      ["a", "b"],
      ["1", "2"],
      ["3", "4"],
    ]);
    expect(table.columns.map((c) => c.name)).toEqual(["a", "b"]);
    expect(table.rows).toEqual([
      ["1", "2"],
      ["3", "4"],
    ]);
    expect(issues).toEqual([]);
  });

  it("handles a header-only file", () => {
    const { table, issues } = normalizeDelimitedRows([["a", "b"]]);
    expect(table.columns).toHaveLength(2);
    expect(table.rows).toEqual([]);
    expect(issues).toEqual([]);
  });

  it("pads short rows with null and reports them", () => {
    const { table, issues } = normalizeDelimitedRows([["a", "b", "c"], ["1"], ["1", "2", "3"], ["1", "2"]]);
    expect(table.rows).toEqual([
      ["1", null, null],
      ["1", "2", "3"],
      ["1", "2", null],
    ]);
    expect(issues).toEqual([
      expect.objectContaining({ code: "short_rows", count: 2, sampleRows: [1, 3] }),
    ]);
  });

  it("adds columns for long rows instead of dropping values", () => {
    const { table, issues } = normalizeDelimitedRows([
      ["a", "b"],
      ["1", "2", "extra", "more"],
      ["3", "4"],
    ]);
    expect(table.columns.map((c) => c.name)).toEqual(["a", "b", "column_3", "column_4"]);
    expect(table.columns[2].originalName).toBe("");
    expect(table.rows).toEqual([
      ["1", "2", "extra", "more"],
      ["3", "4", null, null],
    ]);
    expect(issues.map((i) => i.code)).toEqual(["long_rows"]);
    expect(issues[0]).toMatchObject({ count: 1, sampleRows: [1] });
  });

  it("reports at most 5 sample rows but counts them all", () => {
    const rows = [["a", "b"], ...Array.from({ length: 8 }, () => ["1"])];
    const [issue] = normalizeDelimitedRows(rows).issues;
    expect(issue.count).toBe(8);
    expect(issue.sampleRows).toEqual([1, 2, 3, 4, 5]);
  });

  it("keeps every row the same width as the columns", () => {
    const { table } = normalizeDelimitedRows([["a"], ["1", "2"], [], ["1", "2", "3"]]);
    for (const row of table.rows) expect(row).toHaveLength(table.columns.length);
  });

  it("does not put cell values into issue messages", () => {
    const { issues } = normalizeDelimitedRows([
      ["a", "a", ""],
      ["SECRET_SENTINEL"],
      ["x", "y", "z", "SECRET_SENTINEL"],
    ]);
    expect(issues.length).toBeGreaterThan(0);
    for (const issue of issues) expect(issue.message).not.toContain("SECRET_SENTINEL");
  });
});
