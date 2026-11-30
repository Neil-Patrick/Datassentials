import { describe, expect, it } from "vitest";
import { TYPE_THRESHOLD } from "@/lib/limits";
import { MISSING_TOKENS } from "@/lib/missing";
import { parseDelimited } from "@/lib/parse/delimited";
import { parseJsonRecords } from "@/lib/parse/json";
import { countDuplicateRows, ENGINE_VERSION, profileTable, truncateForDisplay } from "@/lib/profile";
import type { DatasetSource, DatasetProfile } from "@/lib/types";

const CSV_SOURCE: DatasetSource = { fileName: "test.csv", format: "csv", sizeBytes: 0, delimiter: "," };

function profileCsv(text: string): DatasetProfile {
  const { table, issues } = parseDelimited(text, { format: "csv" });
  return profileTable(table, CSV_SOURCE, issues);
}

function profileJson(text: string): DatasetProfile {
  const { table, issues } = parseJsonRecords(text);
  return profileTable(table, { ...CSV_SOURCE, format: "json", delimiter: null }, issues);
}

const col = (profile: DatasetProfile, name: string) => {
  const found = profile.columns.find((c) => c.name === name);
  if (!found) throw new Error(`no column ${name}`);
  return found;
};

describe("profileTable: dataset level", () => {
  const csv = "id,city,score\n1,Paris,3\n2,,4\n3,Rome,NA\n4,Paris,";
  const profile = profileCsv(csv);

  it("counts rows, columns, and cells", () => {
    expect(profile).toMatchObject({ rowCount: 4, columnCount: 3, totalCells: 12 });
  });

  it("counts missing cells overall", () => {
    expect(profile.missingCellCount).toBe(3);
    expect(profile.missingPct).toBeCloseTo(25, 10);
  });

  it("passes the source and issues through and records the rules", () => {
    expect(profile.source).toEqual(CSV_SOURCE);
    expect(profile.issues).toEqual([]);
    expect(profile.rules).toEqual({
      missingTokens: [...MISSING_TOKENS],
      typeThreshold: TYPE_THRESHOLD,
      engineVersion: ENGINE_VERSION,
    });
  });

  it("includes parse issues", () => {
    expect(profileCsv("a,a\n1").issues.map((i) => i.code)).toEqual(["duplicate_header", "short_rows"]);
  });

  it("handles a header-only file without NaN", () => {
    const p = profileCsv("a,b\n");
    expect(p).toMatchObject({ rowCount: 0, columnCount: 2, totalCells: 0, missingPct: 0, duplicateRowCount: 0 });
    for (const c of p.columns) {
      expect(c).toMatchObject({
        type: "empty",
        missingCount: 0,
        missingPct: 0,
        uniqueCount: 0,
        stats: null,
        topValues: null,
        valueCounts: null,
        examples: [],
      });
    }
  });

  it("reports progress per column, then the duplicate check", () => {
    const { table } = parseDelimited("a,b,c,d\n1,2,3,4", { format: "csv" });
    const steps: string[] = [];
    profileTable(table, CSV_SOURCE, [], (step, f) => steps.push(`${step}:${f}`));
    expect(steps).toEqual(["columns:0.25", "columns:0.5", "columns:0.75", "columns:1", "duplicates:null"]);
  });

  it("finds the date range of a date column with a few non-dates", () => {
    const dates = Array.from({ length: 40 }, (_, i) => `2024-02-${String((i % 28) + 1).padStart(2, "0")}`);
    const c = col(profileCsv(`d\n${[...dates, "unknown", "2023-12-31"].join("\n")}`), "d");
    expect(c.type).toBe("date");
    expect(c.stats).toEqual({ kind: "date", count: 41, min: "2023-12-31", max: "2024-02-28" });
    expect(c.nonConformingExamples).toEqual(["unknown"]);
  });

  it("is deterministic", () => {
    expect(profileCsv(csv)).toEqual(profileCsv(csv));
  });

  it("handles a very wide file", () => {
    const header = Array.from({ length: 2000 }, (_, i) => `c${i}`).join(",");
    const rows = Array.from({ length: 10 }, (_, r) =>
      Array.from({ length: 2000 }, (_, i) => String(i * r)).join(","),
    ).join("\n");
    const p = profileCsv(`${header}\n${rows}`);
    expect(p.columnCount).toBe(2000);
    expect(p.columns).toHaveLength(2000);
    expect(col(p, "c1999").type).toBe("integer");
  });
});

describe("profileTable: duplicate rows", () => {
  it("counts repeats after the first occurrence, like pandas", () => {
    expect(profileCsv("a,b\n1,x\n1,x\n1,x\n2,y").duplicateRowCount).toBe(2);
  });

  it("treats different missing tokens as equal", () => {
    expect(profileCsv("a,b\n1,\n1,NA\n1,null").duplicateRowCount).toBe(2);
  });

  it("does not ignore whitespace differences", () => {
    expect(profileCsv("a,b\n1,x\n1, x").duplicateRowCount).toBe(0);
  });

  it("returns 0 for unique rows", () => {
    expect(profileCsv("a\n1\n2\n3").duplicateRowCount).toBe(0);
  });

  it("does not confuse cells that contain the delimiter", () => {
    expect(countDuplicateRows([["a,b", "c"], ["a", "b,c"]])).toBe(0);
  });

  it("distinguishes JSON numbers from strings", () => {
    expect(countDuplicateRows([[1], ["1"]])).toBe(0);
  });

  it("distinguishes booleans from their text", () => {
    expect(countDuplicateRows([[true], ["true"], [false], ["false"]])).toBe(0);
  });

  it("counts duplicates that are far apart", () => {
    const rows = Array.from({ length: 1000 }, (_, i) => [String(i)]);
    rows.push(["0"], ["999"]);
    expect(countDuplicateRows(rows)).toBe(2);
  });

  it("returns 0 for no rows", () => {
    expect(countDuplicateRows([])).toBe(0);
  });

  describe("stays exact when every row has the same hash", () => {
    const collide = () => 42;
    it.each<[string, (string | number | boolean | null)[][], number]>([
      ["all distinct", [["a"], ["b"], ["c"]], 0],
      ["repeats", [["a"], ["b"], ["a"], ["a"], ["b"]], 3],
      ["missing tokens equal", [["", "x"], ["NA", "x"], [null, "x"]], 2],
      ["types differ", [[1], ["1"], [true], ["true"]], 0],
      ["cell boundaries differ", [["a,b", "c"], ["a", "b,c"]], 0],
    ])("%s", (_label, rows, expected) => {
      expect(countDuplicateRows(rows, collide)).toBe(expected);
    });
  });

  it("matches a simple reference implementation on random data", () => {
    // Deterministic pseudo-random rows from a tiny alphabet, so many repeat.
    let seed = 12345;
    const rand = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
    const alphabet = ["a", "b", "", "NA", "1", 1, true, null] as const;
    const rows = Array.from({ length: 3000 }, () =>
      Array.from({ length: 3 }, () => alphabet[Math.floor(rand() * alphabet.length)]),
    );
    const reference = (() => {
      const seen = new Set<string>();
      let dupes = 0;
      for (const row of rows) {
        const key = JSON.stringify(row.map((c) => (c === "" || c === "NA" || c === null ? null : c)));
        if (seen.has(key)) dupes++;
        else seen.add(key);
      }
      return dupes;
    })();
    expect(reference).toBeGreaterThan(0);
    expect(countDuplicateRows(rows)).toBe(reference);
    expect(countDuplicateRows(rows, () => 7)).toBe(reference);
    expect(countDuplicateRows(rows, (row) => row.length)).toBe(reference);
  });
});

describe("profileTable: columns", () => {
  it("counts missing values per column", () => {
    const c = col(profileCsv("x\n1\n\nNA\n4\n "), "x");
    // The blank line is skipped by the parser; " " and NA are missing.
    expect(c).toMatchObject({ missingCount: 2, nonMissingCount: 2 });
    expect(c.missingPct).toBeCloseTo(50, 10);
  });

  it("counts unique values excluding missing", () => {
    expect(col(profileCsv("x\na\nb\na\n\nNA"), "x").uniqueCount).toBe(2);
  });

  it("keeps the first 5 distinct values as examples, in row order", () => {
    const c = col(profileCsv("x\nf\na\nf\nb\nc\nd\ne\ng"), "x");
    expect(c.examples).toEqual(["f", "a", "b", "c", "d"]);
  });

  it("truncates long display values but counts the full value", () => {
    const long = "y".repeat(150);
    const c = col(profileCsv(`x\n${long}\n${long}y`), "x");
    expect(c.uniqueCount).toBe(2);
    expect(c.examples[0]).toBe(`${"y".repeat(100)}…`);
  });

  it("profiles an integer column", () => {
    const c = col(profileCsv("n\n1\n2\n3\n4\n"), "n");
    expect(c.type).toBe("integer");
    expect(c.stats).toEqual({ kind: "numeric", count: 4, min: 1, max: 4, mean: 2.5, median: 2.5, std: expect.closeTo(1.2909944487358056, 12) });
    expect(c.topValues).toBeNull();
  });

  it("parses numeric strings with signs and padding", () => {
    const c = col(profileCsv("n\n+7\n007\n -3 "), "n");
    expect(c.stats).toMatchObject({ min: -3, max: 7, median: 7 });
  });

  it("types integers mixed with floats as float and uses every value", () => {
    const c = col(profileCsv("n\n1\n2.5\n3"), "n");
    expect(c.type).toBe("float");
    expect(c.stats).toMatchObject({ count: 3, mean: 6.5 / 3 });
  });

  it("excludes non-conforming values from stats and samples them", () => {
    const values = [...Array.from({ length: 96 }, (_, i) => String(i + 1)), "n/k", "?", "oops", "?"];
    const c = col(profileCsv(`n\n${values.join("\n")}`), "n");
    expect(c.type).toBe("integer");
    expect(c.conformingCount).toBe(96);
    expect(c.stats).toMatchObject({ count: 96, min: 1, max: 96 });
    expect(c.nonConformingExamples).toEqual(["n/k", "?", "oops"]);
  });

  it("profiles a categorical column with top values", () => {
    const rows = ["a", "b", "a", "c", "a", "b", "d", "e", "f", "a", "b", "c", "a", "b"];
    const c = col(profileCsv(`x\n${rows.join("\n")}`), "x");
    expect(c.type).toBe("categorical");
    expect(c.topValues).toEqual([
      { value: "a", count: 5 },
      { value: "b", count: 4 },
      { value: "c", count: 2 },
      { value: "d", count: 1 },
      { value: "e", count: 1 },
    ]);
    expect(c.valueCounts).toHaveLength(6);
  });

  it("profiles a boolean column with top values", () => {
    const c = col(profileCsv("b\ntrue\nfalse\ntrue"), "b");
    expect(c.type).toBe("boolean");
    expect(c.topValues).toEqual([
      { value: "true", count: 2 },
      { value: "false", count: 1 },
    ]);
  });

  it("keeps full value counts for low-cardinality numeric targets", () => {
    const c = col(profileCsv("label\n0\n0\n0\n1"), "label");
    expect(c.type).toBe("integer");
    expect(c.topValues).toBeNull();
    expect(c.valueCounts).toEqual([
      { value: "0", count: 3 },
      { value: "1", count: 1 },
    ]);
  });

  it("drops value counts above 50 distinct values", () => {
    const values = Array.from({ length: 51 }, (_, i) => `v${i}`);
    const c = col(profileCsv(`x\n${values.join("\n")}`), "x");
    expect(c.type).toBe("text");
    expect(c.valueCounts).toBeNull();
    expect(c.topValues).toBeNull();
  });

  it("profiles a date-only column with YYYY-MM-DD min and max", () => {
    const c = col(profileCsv("d\n2024-03-01\n2023-12-31\n2024/01/15"), "d");
    expect(c.type).toBe("date");
    expect(c.stats).toEqual({ kind: "date", count: 3, min: "2023-12-31", max: "2024-03-01" });
  });

  it("profiles a datetime column with full ISO min and max in UTC", () => {
    const c = col(profileCsv("d\n2024-01-01T10:00:00+02:00\n2024-01-01"), "d");
    expect(c.stats).toMatchObject({ min: "2024-01-01T00:00:00.000Z", max: "2024-01-01T08:00:00.000Z" });
  });

  it("profiles an all-missing column as empty", () => {
    const c = col(profileCsv("a,b\n1,\n2,NA\n3,"), "b");
    expect(c).toMatchObject({ type: "empty", missingCount: 3, missingPct: 100, uniqueCount: 0, stats: null });
  });

  it("profiles a mixed column with kind counts and no stats", () => {
    const c = col(profileCsv("m\n1\nabc\n2024-01-01\ntrue"), "m");
    expect(c.type).toBe("mixed");
    expect(c.kindCounts).toEqual({ boolean: 1, integer: 1, float: 0, date: 1, string: 1 });
    expect(c.stats).toBeNull();
    expect(c.nonConformingExamples).toEqual([]);
  });

  it("keeps Unicode values and headers", () => {
    const p = profileCsv("都市,emoji\n東京,😀\n東京,🇨🇭\nZürich,😀");
    expect(col(p, "都市").valueCounts).toEqual([
      { value: "東京", count: 2 },
      { value: "Zürich", count: 1 },
    ]);
    expect(col(p, "emoji").uniqueCount).toBe(2);
  });

  it("treats NFC and NFD forms as different values", () => {
    const nfc = "café";
    const nfd = "café";
    expect(col(profileCsv(`x\n${nfc}\n${nfd}`), "x").uniqueCount).toBe(2);
  });

  it("profiles JSON with native types", () => {
    const p = profileJson('[{"n": 1, "f": 1.5, "b": true}, {"n": 2, "f": 2, "b": false}, {"n": null, "b": true}]');
    expect(col(p, "n")).toMatchObject({ type: "integer", missingCount: 1 });
    expect(col(p, "f")).toMatchObject({ type: "float", missingCount: 1 });
    expect(col(p, "f").stats).toMatchObject({ mean: 1.75 });
    expect(col(p, "b").type).toBe("boolean");
  });
});

describe("truncateForDisplay", () => {
  it("leaves short values unchanged", () => {
    expect(truncateForDisplay("short")).toBe("short");
  });

  it("does not split emoji", () => {
    const value = "😀".repeat(120);
    const truncated = truncateForDisplay(value);
    expect(Array.from(truncated)).toHaveLength(101);
    expect(truncated.endsWith("😀…")).toBe(true);
  });

  it("does not truncate 100 emoji (200 UTF-16 units)", () => {
    const value = "😀".repeat(100);
    expect(truncateForDisplay(value)).toBe(value);
  });
});
