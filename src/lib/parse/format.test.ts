import { describe, expect, it } from "vitest";
import { detectFormat, FILE_INPUT_ACCEPT } from "@/lib/parse/format";
import type { SourceFormat } from "@/lib/types";

describe("detectFormat", () => {
  it.each<[string, string, SourceFormat | null]>([
    ["data.csv", "text/csv", "csv"],
    ["data.tsv", "", "tsv"],
    ["data.json", "application/json", "json"],
    ["DATA.CSV", "", "csv"],
    ["my.data.v2.json", "", "json"],
    // Extension wins over an unreliable MIME type.
    ["export.csv", "application/vnd.ms-excel", "csv"],
    ["data.json", "text/plain", "json"],
    // Unsupported extensions are rejected even with a supported MIME type.
    ["data.txt", "text/csv", null],
    ["data.xlsx", "", null],
    ["data.ndjson", "application/json", null],
    ["data.jsonl", "", null],
    // No extension: fall back to MIME type.
    ["data", "text/csv", "csv"],
    ["data", "text/csv; charset=utf-8", "csv"],
    ["data", "text/tab-separated-values", "tsv"],
    ["data", "application/json", "json"],
    ["data", "", null],
    // Dotfiles and trailing dots have no usable extension.
    [".csv", "", null],
    ["data.", "", null],
  ])("detects %j (%j) as %s", (name, mime, expected) => {
    expect(detectFormat(name, mime)).toBe(expected);
  });

  it("works without a MIME type", () => {
    expect(detectFormat("a.csv")).toBe("csv");
  });
});

describe("FILE_INPUT_ACCEPT", () => {
  it("lists every supported extension", () => {
    for (const ext of [".csv", ".tsv", ".json"]) expect(FILE_INPUT_ACCEPT).toContain(ext);
  });
});
