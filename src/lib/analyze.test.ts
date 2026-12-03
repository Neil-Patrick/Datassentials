import { describe, expect, it, vi } from "vitest";
import { createProgressThrottle, runAnalysis, type AnalysisEvent, type AnalysisInput } from "@/lib/analyze";
import { MAX_FILE_BYTES } from "@/lib/limits";
import type { SourceFormat } from "@/lib/types";

function input(text: string, format: SourceFormat = "csv", sizeBytes = text.length): AnalysisInput {
  return { fileName: `data.${format}`, sizeBytes, format, readText: async () => text };
}

async function collect(analysisInput: AnalysisInput): Promise<AnalysisEvent[]> {
  const events: AnalysisEvent[] = [];
  await runAnalysis(analysisInput, (e) => events.push(e));
  return events;
}

function final(events: AnalysisEvent[]) {
  const terminal = events.filter((e) => e.type !== "progress");
  expect(terminal).toHaveLength(1);
  expect(events.at(-1)).toBe(terminal[0]);
  return terminal[0];
}

describe("runAnalysis: success", () => {
  it("emits progress through each phase, then one result", async () => {
    const events = await collect(input("a,b\n1,2\n3,4"));
    const phases = events.filter((e) => e.type === "progress").map((e) => e.phase);
    expect([...new Set(phases)]).toEqual(["reading", "parsing", "profiling", "duplicates"]);

    const result = final(events);
    expect(result.type).toBe("result");
    if (result.type !== "result") return;
    expect(result.profile).toMatchObject({ rowCount: 2, columnCount: 2 });
    expect(result.profile.source).toEqual({ fileName: "data.csv", format: "csv", sizeBytes: 11, delimiter: "," });
  });

  it("keeps progress fractions within 0..1 (null while reading and checking duplicates)", async () => {
    const events = await collect(input("a\n1"));
    for (const e of events) {
      if (e.type !== "progress") continue;
      if (e.phase === "reading" || e.phase === "duplicates") expect(e.fraction).toBeNull();
      else expect(e.fraction).toBeGreaterThanOrEqual(0);
      if (e.fraction !== null) expect(e.fraction).toBeLessThanOrEqual(1);
    }
  });

  it("analyzes TSV with a tab delimiter", async () => {
    const result = final(await collect(input("a\tb\n1\t2", "tsv")));
    expect(result.type === "result" && result.profile.source.delimiter).toBe("\t");
  });

  it("analyzes JSON with a null delimiter", async () => {
    const result = final(await collect(input('[{"a": 1}, {"a": 2}]', "json")));
    expect(result.type).toBe("result");
    if (result.type !== "result") return;
    expect(result.profile).toMatchObject({ rowCount: 2, columnCount: 1 });
    expect(result.profile.source.delimiter).toBeNull();
  });

  it("produces a structured-cloneable result", async () => {
    const result = final(await collect(input("a,b\n1,x\n2,y")));
    expect(structuredClone(result)).toEqual(result);
  });
});

describe("runAnalysis: onTable", () => {
  it("hands the parsed table over just before the result, for chart queries", async () => {
    const order: string[] = [];
    let rows: unknown[][] = [];
    await runAnalysis(input("a,b\n1,2\n3,4"), (e) => order.push(e.type), {
      onTable: (table) => {
        order.push("table");
        rows = table.rows;
      },
    });
    expect(order.slice(-2)).toEqual(["table", "result"]);
    expect(rows).toEqual([
      ["1", "2"],
      ["3", "4"],
    ]);
  });

  it("is not called when the analysis fails", async () => {
    const onTable = vi.fn();
    await runAnalysis(input("", "csv"), () => {}, { onTable });
    expect(onTable).not.toHaveBeenCalled();
  });
});

describe("runAnalysis: errors", () => {
  it("rejects a file over the size limit without reading it", async () => {
    const readText = vi.fn(async () => "a\n1");
    const events = await collect({ fileName: "big.csv", sizeBytes: MAX_FILE_BYTES + 1, format: "csv", readText });
    expect(readText).not.toHaveBeenCalled();
    expect(events).toEqual([{ type: "error", code: "too_large", message: expect.stringContaining("50 MB") }]);
  });

  it("accepts a file exactly at the size limit", async () => {
    const result = final(await collect(input("a\n1", "csv", MAX_FILE_BYTES)));
    expect(result.type).toBe("result");
  });

  it.each<[string, string, SourceFormat, string]>([
    ["empty CSV", "", "csv", "empty_file"],
    ["empty JSON array", "[]", "json", "empty_file"],
    ["invalid JSON", "[{", "json", "invalid_json"],
    ["JSON object", '{"a": 1}', "json", "not_array_of_objects"],
  ])("reports %s as %s", async (_label, text, format, code) => {
    expect(final(await collect(input(text, format)))).toMatchObject({ type: "error", code });
  });

  it("hides the message of unexpected errors", async () => {
    const events = await collect({
      fileName: "x.csv",
      sizeBytes: 10,
      format: "csv",
      readText: async () => {
        throw new Error("boom SECRET_SENTINEL");
      },
    });
    const error = final(events);
    expect(error).toMatchObject({ type: "error", code: "internal" });
    expect(JSON.stringify(error)).not.toContain("SECRET");
  });

  it.each<[string, string, SourceFormat]>([
    ["invalid JSON", '[{"a": SECRET_SENTINEL}]', "json"],
    ["non-object JSON item", '[{"a": 1}, "SECRET_SENTINEL"]', "json"],
    ["nested JSON column", '[{"SECRET_KEY_OK": {"v": "SECRET_SENTINEL"}}]', "json"],
    ["broken CSV quoting", 'a,b\n1,"SECRET_SENTINEL\n2,3', "csv"],
    ["ragged CSV", "a,a,\nSECRET_SENTINEL\n1,2,3,SECRET_SENTINEL", "csv"],
  ])("never puts cell values in error or issue messages (%s)", async (_label, text, format) => {
    const events = await collect(input(text, format));
    const last = final(events);
    const messages =
      last.type === "error" ? [last.message] : last.type === "result" ? last.profile.issues.map((i) => i.message) : [];
    for (const message of messages) expect(message).not.toContain("SECRET_SENTINEL");
  });
});

describe("createProgressThrottle", () => {
  function setup(intervalMs = 100) {
    let time = 0;
    const events: AnalysisEvent[] = [];
    const progress = createProgressThrottle(
      (e) => events.push(e),
      intervalMs,
      () => time,
    );
    const fractions = () => events.map((e) => (e.type === "progress" ? `${e.phase}:${e.fraction}` : ""));
    return { progress, fractions, advance: (ms: number) => (time += ms) };
  }

  it("drops updates inside the interval and sends them after it", () => {
    const { progress, fractions, advance } = setup();
    progress("parsing", 0);
    progress("parsing", 0.1);
    advance(50);
    progress("parsing", 0.2);
    advance(60);
    progress("parsing", 0.3);
    expect(fractions()).toEqual(["parsing:0", "parsing:0.3"]);
  });

  it("always sends a phase change and a fraction of 1", () => {
    const { progress, fractions } = setup();
    progress("parsing", 0);
    progress("parsing", 1);
    progress("profiling", 0);
    progress("profiling", 0.5);
    progress("profiling", 1);
    expect(fractions()).toEqual(["parsing:0", "parsing:1", "profiling:0", "profiling:1"]);
  });

  it("never repeats the last value", () => {
    const { progress, fractions, advance } = setup();
    progress("parsing", 1);
    advance(500);
    progress("parsing", 1);
    expect(fractions()).toEqual(["parsing:1"]);
  });
});
