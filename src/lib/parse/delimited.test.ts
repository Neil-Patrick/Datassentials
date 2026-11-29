import { describe, expect, it } from "vitest";
import { AnalysisError } from "@/lib/errors";
import { parseDelimited } from "@/lib/parse/delimited";

const csv = (text: string, chunkSize?: number) => parseDelimited(text, { format: "csv", chunkSize });

describe("parseDelimited: empty input", () => {
  it.each([
    ["empty string", ""],
    ["whitespace only", "  \n\t\n  "],
    ["BOM only", "﻿"],
    ["blank lines only", "\n\n\r\n"],
  ])("rejects %s with empty_file", (_label, text) => {
    expect(() => csv(text)).toThrow(AnalysisError);
    try {
      csv(text);
    } catch (error) {
      expect((error as AnalysisError).code).toBe("empty_file");
    }
  });

  it("accepts a header-only file with zero rows", () => {
    const { table } = csv("a,b,c\n");
    expect(table.columns.map((c) => c.name)).toEqual(["a", "b", "c"]);
    expect(table.rows).toEqual([]);
  });
});

describe("parseDelimited: CSV structure", () => {
  it("parses a basic file and keeps values as strings", () => {
    const { table, delimiter, issues } = csv("id,zip,score\n1,007,3.5\n");
    expect(delimiter).toBe(",");
    expect(table.rows).toEqual([["1", "007", "3.5"]]);
    expect(issues).toEqual([]);
  });

  it("strips a UTF-8 BOM from the first header", () => {
    const { table } = csv("﻿id,name\n1,x");
    expect(table.columns[0].name).toBe("id");
    expect(table.columns[0].originalName).toBe("id");
  });

  it("keeps delimiters inside quotes in one cell", () => {
    expect(csv('name,age\n"Smith, John",42').table.rows).toEqual([["Smith, John", "42"]]);
  });

  it("unescapes doubled quotes", () => {
    expect(csv('q\n"She said ""hi"""').table.rows).toEqual([['She said "hi"']]);
  });

  it("keeps line breaks inside quotes in one cell without adding rows", () => {
    const { table } = csv('id,note\n1,"line one\nline two"\n2,plain');
    expect(table.rows).toEqual([
      ["1", "line one\nline two"],
      ["2", "plain"],
    ]);
  });

  it("handles CRLF line endings", () => {
    expect(csv("a,b\r\n1,2\r\n3,4\r\n").table.rows).toEqual([
      ["1", "2"],
      ["3", "4"],
    ]);
  });

  it("does not add a row for a trailing newline", () => {
    expect(csv("a\n1\n").table.rows).toHaveLength(1);
  });

  it("skips fully empty lines but keeps rows of empty values", () => {
    const { table } = csv("a,b\n1,2\n\n,\n3,4");
    expect(table.rows).toEqual([
      ["1", "2"],
      ["", ""],
      ["3", "4"],
    ]);
  });

  it("does not trim cell values", () => {
    expect(csv("a,b\n  x , y").table.rows).toEqual([["  x ", " y"]]);
  });

  it("pads short rows and extends long rows", () => {
    const { table, issues } = csv("a,b,c\n1\n1,2,3,4");
    expect(table.columns.map((c) => c.name)).toEqual(["a", "b", "c", "column_4"]);
    expect(table.rows).toEqual([
      ["1", null, null, null],
      ["1", "2", "3", "4"],
    ]);
    expect(issues.map((i) => i.code).sort()).toEqual(["long_rows", "short_rows"]);
  });

  it("renames blank and duplicate headers", () => {
    const { table, issues } = csv("id,,id\n1,2,3");
    expect(table.columns.map((c) => c.name)).toEqual(["id", "column_2", "id_2"]);
    expect(issues.map((i) => i.code)).toEqual(["blank_header", "duplicate_header"]);
  });

  it("parses a single-column file without a delimiter warning", () => {
    const { table, issues, delimiter } = csv("name\nAda\nGrace");
    expect(delimiter).toBe(",");
    expect(table.rows).toEqual([["Ada"], ["Grace"]]);
    expect(issues).toEqual([]);
  });

  it("keeps Unicode values intact", () => {
    const { table } = csv("city,emoji,rtl\n東京,😀,שלום\nZürich,🇨🇭,مرحبا");
    expect(table.rows).toEqual([
      ["東京", "😀", "שלום"],
      ["Zürich", "🇨🇭", "مرحبا"],
    ]);
  });

  it("handles a very wide file", () => {
    const header = Array.from({ length: 2000 }, (_, i) => `c${i}`).join(",");
    const row = Array.from({ length: 2000 }, (_, i) => String(i)).join(",");
    const { table } = csv(`${header}\n${row}\n${row}`);
    expect(table.columns).toHaveLength(2000);
    expect(table.rows).toHaveLength(2);
    expect(table.rows[1][1999]).toBe("1999");
  });

  it("reports an unclosed quote as a warning with its data row", () => {
    const { issues } = csv('a,b\n1,2\n3,"oops\n4,5');
    expect(issues).toEqual([
      expect.objectContaining({ code: "delimited_parse_warning", count: 1, sampleRows: [2] }),
    ]);
    expect(issues[0].message).not.toContain("oops");
  });
});

describe("parseDelimited: delimiters", () => {
  it("auto-detects semicolons in a .csv file", () => {
    const { table, delimiter } = csv("a;b\n1,5;2\n3;4");
    expect(delimiter).toBe(";");
    expect(table.rows).toEqual([
      ["1,5", "2"],
      ["3", "4"],
    ]);
  });

  it("auto-detects pipes in a .csv file", () => {
    expect(csv("a|b\n1|2").delimiter).toBe("|");
  });

  it("always splits TSV on tabs, keeping commas in values", () => {
    const { table, delimiter } = parseDelimited("name\tnote\nAda\tfirst, best\n", { format: "tsv" });
    expect(delimiter).toBe("\t");
    expect(table.rows).toEqual([["Ada", "first, best"]]);
  });
});

describe("parseDelimited: chunking and progress", () => {
  const text =
    "id;note;quoted\n" +
    Array.from({ length: 200 }, (_, i) => `${i};a,b;"multi\nline ${i}"`).join("\n");

  it("gives the same result in small chunks as in one chunk", () => {
    const whole = csv(text);
    const chunked = csv(text, 64);
    expect(chunked).toEqual(whole);
    expect(chunked.table.rows).toHaveLength(200);
    expect(chunked.delimiter).toBe(";");
  });

  it("reports monotonic progress that ends at 1", () => {
    const fractions: number[] = [];
    parseDelimited(text, { format: "csv", chunkSize: 64, onProgress: (f) => fractions.push(f) });
    expect(fractions.length).toBeGreaterThan(2);
    for (let i = 1; i < fractions.length; i++) {
      expect(fractions[i]).toBeGreaterThanOrEqual(fractions[i - 1]);
    }
    expect(fractions.every((f) => f >= 0 && f <= 1)).toBe(true);
    expect(fractions.at(-1)).toBe(1);
  });

  it("numbers quote problems correctly across chunks", () => {
    const rows = Array.from({ length: 50 }, (_, i) => `${i},x`);
    rows.push('50,"unclosed');
    const { issues } = csv(`a,b\n${rows.join("\n")}`, 32);
    expect(issues[0]).toMatchObject({ code: "delimited_parse_warning", sampleRows: [51] });
  });
});
