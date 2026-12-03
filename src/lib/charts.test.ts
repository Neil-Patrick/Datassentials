import { describe, expect, it } from "vitest";
import {
  categories,
  ChartError,
  crosstab,
  groups,
  histogram,
  niceStep,
  PARTS_LIMIT,
  runChartQuery,
  scatter,
  suggestCharts,
  timeSeries,
} from "@/lib/charts";
import type { ChartQuery, ScatterResult } from "@/lib/charts";
import { parseDelimited } from "@/lib/parse/delimited";
import { parseJsonRecords } from "@/lib/parse/json";
import { profileTable } from "@/lib/profile";
import type { DatasetSource, Table } from "@/lib/types";

const csv = (text: string): Table => parseDelimited(text, { format: "csv" }).table;
const json = (text: string): Table => parseJsonRecords(text).table;
/** One-column CSV from a list of cells. */
const column = (name: string, cells: (string | number)[]) => csv([name, ...cells.map(String)].join("\n"));

describe("histogram", () => {
  it("gives small-range integers one bin per value", () => {
    const r = histogram(column("n", [1, 2, 2, 3, 5]), "n");
    expect(r.bins.map((b) => [b.start, b.count])).toEqual([
      [1, 1],
      [2, 2],
      [3, 1],
      [4, 0],
      [5, 1],
    ]);
  });

  it("uses Sturges' rule with round edges for wide ranges, and the max lands in the last bin", () => {
    const values = Array.from({ length: 100 }, (_, i) => i * 1.37);
    const r = histogram(column("x", values), "x");
    // ceil(log2 100) + 1 = 8 target bins over 0..135.63 -> step 20 (nice), 7 bins.
    expect(r.bins[0].start).toBe(0);
    expect(r.bins.every((b) => b.end - b.start === 20)).toBe(true);
    expect(r.bins.reduce((s, b) => s + b.count, 0)).toBe(100);
    expect(r.bins.at(-1)!.end).toBeGreaterThanOrEqual(135.63);
  });

  it("keeps a value on the last edge in the last bin", () => {
    const r = histogram(column("x", [0, 0.5, 10.5, 40]), "x");
    expect(r.bins.reduce((s, b) => s + b.count, 0)).toBe(4);
    expect(r.bins.at(-1)!.end).toBeGreaterThanOrEqual(40);
  });

  it("handles negatives and float noise in edges", () => {
    const r = histogram(column("x", [-0.3, -0.1, 0.1, 0.2, 0.3, 0.7, 0.9, 1.1, 1.3]), "x");
    for (const b of r.bins) expect(String(b.start).length).toBeLessThan(8);
    expect(r.bins[0].start).toBeLessThanOrEqual(-0.3);
  });

  it("gives a single distinct value one bin", () => {
    expect(histogram(column("x", [4, 4, 4]), "x").bins).toEqual([{ start: 4, end: 4, count: 3 }]);
  });

  it("counts missing and non-numeric values instead of plotting them", () => {
    // Two columns, so the blank x cell is not skipped as an empty line.
    const r = histogram(csv("x,k\n1,a\nNA,a\n,a\nabc,a\n2,a\n2024-01-01,a"), "x");
    expect(r.coverage).toEqual({ used: 2, missing: 2, skipped: 2 });
  });

  it("returns no bins for an all-missing or header-only column", () => {
    expect(histogram(column("x", ["NA", ""]), "x").bins).toEqual([]);
    expect(histogram(csv("x\n"), "x")).toMatchObject({ bins: [], coverage: { used: 0 } });
  });

  it("reads JSON numbers as they are", () => {
    const r = histogram(json('[{"x":1},{"x":2.5},{"x":null},{"x":"7"}]'), "x");
    expect(r.coverage).toEqual({ used: 3, missing: 1, skipped: 0 });
  });
});

describe("niceStep", () => {
  it("rounds up to 1, 2, 2.5 or 5 times a power of ten", () => {
    expect(niceStep(0.7)).toBe(1);
    expect(niceStep(1.3)).toBe(2);
    expect(niceStep(2.2)).toBe(2.5);
    expect(niceStep(3)).toBe(5);
    expect(niceStep(17)).toBe(20);
    expect(niceStep(0.012)).toBeCloseTo(0.02, 12);
  });
});

describe("categories", () => {
  it("ranks by count, ties in code-unit order, and combines the rest as Other", () => {
    const r = categories(column("c", ["b", "a", "c", "a", "b", "d", "e"]), "c", 3);
    expect(r.items).toEqual([
      { label: "a", count: 2 },
      { label: "b", count: 2 },
      { label: "c", count: 1 },
    ]);
    expect(r.other).toEqual({ count: 2, categories: 2 });
  });

  it("has no Other when everything fits, and counts missing values", () => {
    const r = categories(column("c", ["x", "NA", "y", " "]), "c");
    expect(r.other).toBeNull();
    expect(r.coverage).toEqual({ used: 2, missing: 2, skipped: 0 });
  });

  it("keeps Unicode labels and truncates very long ones for display", () => {
    const long = "é".repeat(150);
    const r = categories(column("c", ["日本", long]), "c");
    expect(r.items.map((i) => i.label)).toContain("日本");
    expect(r.items.find((i) => i.label.startsWith("é"))!.label.length).toBeLessThan(150);
  });

  it("treats a quoted value with a delimiter or line break as one category", () => {
    const r = categories(csv('c\n"a, b"\n"line\nbreak"\n"a, b"'), "c");
    expect(r.items[0]).toEqual({ label: "a, b", count: 2 });
  });
});

describe("groups", () => {
  const t = csv("team,score\nred,1\nblue,4\nred,3\nblue,NA\ngreen,x\n,5\nred,2");

  it("counts rows per group, largest first", () => {
    const r = groups(t, "team", "count");
    expect(r.items).toEqual([
      { label: "red", value: 3, rows: 3 },
      { label: "blue", value: 2, rows: 2 },
      { label: "green", value: 1, rows: 1 },
    ]);
    expect(r.coverage.missing).toBe(1);
  });

  it("sums and averages numeric values, skipping missing and non-numeric ones", () => {
    expect(groups(t, "team", "sum", "score").items).toEqual([
      { label: "red", value: 6, rows: 3 },
      { label: "blue", value: 4, rows: 1 },
    ]);
    const mean = groups(t, "team", "mean", "score");
    expect(mean.items[0]).toEqual({ label: "red", value: 2, rows: 3 });
    expect(mean.coverage).toEqual({ used: 4, missing: 2, skipped: 1 });
  });

  it("leaves out groups beyond the limit and says how many", () => {
    const r = groups(column("g", ["a", "a", "b", "c", "d"]), "g", "count", undefined, 2);
    expect(r.items.map((i) => i.label)).toEqual(["a", "b"]);
    expect(r.omittedGroups).toBe(2);
  });

  it("needs a value column for sum and mean", () => {
    expect(() => groups(t, "team", "mean")).toThrow(ChartError);
  });
});

describe("timeSeries", () => {
  it("counts rows per day and fills empty days", () => {
    const r = timeSeries(column("d", ["2024-01-01", "2024-01-03", "2024-01-03", "NA", "soon"]), "d", "day", "count");
    expect(r.points).toEqual([
      { period: "2024-01-01", value: 1, rows: 1 },
      { period: "2024-01-02", value: 0, rows: 0 },
      { period: "2024-01-03", value: 2, rows: 2 },
    ]);
    expect(r.coverage).toEqual({ used: 3, missing: 1, skipped: 1 });
  });

  it("auto picks days, months or years from the span", () => {
    expect(timeSeries(column("d", ["2024-01-01", "2024-02-15"]), "d", "auto", "count").unit).toBe("day");
    const months = timeSeries(column("d", ["2023-11-30", "2024-02-01"]), "d", "auto", "count");
    expect(months.unit).toBe("day");
    const longer = timeSeries(column("d", ["2023-01-31", "2024-02-01"]), "d", "auto", "count");
    expect(longer.unit).toBe("month");
    expect(longer.points[0].period).toBe("2023-01");
    expect(longer.points).toHaveLength(14);
    expect(timeSeries(column("d", ["1990-05-05", "2024-01-01"]), "d", "auto", "count").unit).toBe("year");
  });

  it("coarsens a unit that would give too many periods", () => {
    const r = timeSeries(column("d", ["2000-01-01", "2010-01-01"]), "d", "day", "count");
    expect(r.unit).toBe("month");
  });

  it("reads times as UTC, so a late-evening time stays on its day", () => {
    const r = timeSeries(column("d", ["2024-03-01T23:30:00", "2024-03-01 00:10"]), "d", "day", "count");
    expect(r.points).toEqual([{ period: "2024-03-01", value: 2, rows: 2 }]);
  });

  it("averages a numeric column per period; an empty period has no mean", () => {
    const t = csv("d,v\n2024-01-01,2\n2024-01-01,4\n2024-01-03,10\n2024-01-03,NA");
    const r = timeSeries(t, "d", "day", "mean", "v");
    expect(r.points.map((p) => p.value)).toEqual([3, null, 10]);
    expect(r.coverage.missing).toBe(1);
  });
});

describe("crosstab", () => {
  it("counts each pair of categories", () => {
    const r = crosstab(csv("a,b\nx,p\nx,q\ny,p\nx,p\n,p"), "a", "b");
    expect(r.rowLabels).toEqual(["x", "y"]);
    expect(r.columnLabels).toEqual(["p", "q"]);
    expect(r.counts).toEqual([
      [2, 1],
      [1, 0],
    ]);
    expect(r.coverage).toEqual({ used: 4, missing: 1, skipped: 0 });
  });

  it("leaves out categories beyond the limit and counts their rows", () => {
    const r = crosstab(csv("a,b\nx,p\nx,p\ny,p\nz,q"), "a", "b", 1);
    expect(r.rowLabels).toEqual(["x"]);
    expect(r.counts).toEqual([[2]]);
    expect(r.omittedRows).toBe(2);
  });
});

describe("scatter", () => {
  it("pairs numeric values and skips rows missing either", () => {
    const r = scatter(csv("x,y\n1,2\n3,NA\nfoo,4\n5,6"), "x", "y");
    expect(r.points).toEqual([
      [1, 2],
      [5, 6],
    ]);
    expect(r.sampled).toBe(false);
    expect(r.coverage).toEqual({ used: 2, missing: 1, skipped: 1 });
  });

  it("samples above the limit, the same way every time, in row order", () => {
    const rows = Array.from({ length: 500 }, (_, i) => `${i},${i * 2}`);
    const t = csv(["x,y", ...rows].join("\n"));
    const a = scatter(t, "x", "y", 50);
    const b = scatter(t, "x", "y", 50);
    expect(a.sampled).toBe(true);
    expect(a.points).toHaveLength(50);
    expect(a.points).toEqual(b.points);
    expect(a.coverage.used).toBe(500);
    const xs = a.points.map((p) => p[0]);
    expect(xs).toEqual([...xs].sort((p, q) => p - q));
    // Drawn from across the file, not just its start.
    expect(Math.max(...xs)).toBeGreaterThan(250);
  });
});

describe("runChartQuery", () => {
  it("dispatches by kind and rejects unknown columns without quoting values", () => {
    const t = column("n", [1, 2]);
    expect(runChartQuery(t, { kind: "histogram", column: "n" }).kind).toBe("histogram");
    expect(() => runChartQuery(t, { kind: "categories", column: "nope" })).toThrow('There is no column named "nope".');
    expect(() => runChartQuery(t, { kind: "pie" } as unknown as ChartQuery)).toThrow(ChartError);
  });

  it("handles a very wide file", () => {
    const header = Array.from({ length: 300 }, (_, i) => `c${i}`).join(",");
    const row = Array.from({ length: 300 }, (_, i) => i).join(",");
    const t = csv(`${header}\n${row}\n${row}`);
    expect((runChartQuery(t, { kind: "scatter", x: "c0", y: "c299" }) as ScatterResult).points).toEqual([
      [0, 299],
      [0, 299],
    ]);
  });
});

describe("suggestCharts", () => {
  const source: DatasetSource = { fileName: "t.csv", format: "csv", sizeBytes: 0, delimiter: "," };
  const suggest = (text: string) => {
    const { table, issues } = parseDelimited(text, { format: "csv" });
    return suggestCharts(profileTable(table, source, issues));
  };

  it("picks one chart per column from its type, in column order", () => {
    const rows = Array.from({ length: 40 }, (_, i) =>
      [
        i,
        i % 3,
        ["a", "b"][i % 2],
        `2024-01-${String((i % 28) + 1).padStart(2, "0")}`,
        `note ${i}`,
        (i % 2 === 0) + "",
      ].join(","),
    );
    const s = suggest(["id,score,group,day,note,flag", ...rows].join("\n"));
    expect(
      s.map((x) => [
        x.form,
        (x.query as { column?: string; date?: string }).column ?? (x.query as { date: string }).date,
      ]),
    ).toEqual([
      ["histogram", "score"],
      ["parts", "group"],
      ["line", "day"],
      ["parts", "flag"],
    ]);
  });

  it("treats a nearly all-distinct integer column as an ID, even with a few duplicates", () => {
    const ids = Array.from({ length: 40 }, (_, i) => String(1000 + i));
    ids.push("1000"); // one duplicate row
    expect(suggest(["id", ...ids].join("\n"))).toEqual([]);
  });

  it("uses a bar chart for categories with more than the parts limit", () => {
    const values = Array.from({ length: 60 }, (_, i) => `k${i % (PARTS_LIMIT + 2)}`);
    expect(suggest(["k", ...values].join("\n"))).toEqual([{ form: "bar", query: { kind: "categories", column: "k" } }]);
  });

  it("suggests nothing for a header-only file or single-valued columns", () => {
    // (An empty file never gets this far: parsing rejects it.)
    expect(suggest("a,b\n")).toEqual([]);
    expect(suggest("a\n1\n1\n1")).toEqual([]);
  });
});
