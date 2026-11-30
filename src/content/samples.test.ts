import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SAMPLES } from "@/content/samples";
import { detectFormat } from "@/lib/parse/format";
import { parseDelimited } from "@/lib/parse/delimited";
import { parseJsonRecords } from "@/lib/parse/json";
import { profileTable } from "@/lib/profile";
import type { DatasetProfile } from "@/lib/types";

/** Profile a sample file exactly as the worker would. */
function profileSample(file: string): DatasetProfile {
  const text = readFileSync(join(process.cwd(), "public", "samples", file), "utf8");
  const format = detectFormat(file)!;
  const parsed =
    format === "json" ? { ...parseJsonRecords(text), delimiter: null } : parseDelimited(text, { format });
  return profileTable(parsed.table, { fileName: file, format, sizeBytes: text.length, delimiter: parsed.delimiter }, parsed.issues);
}

const byId = Object.fromEntries(SAMPLES.map((s) => [s.id, profileSample(s.file)]));
const column = (p: DatasetProfile, name: string) => p.columns.find((c) => c.name === name)!;

describe("sample datasets", () => {
  it.each(SAMPLES)("$file matches its stated rows and columns", (sample) => {
    const profile = byId[sample.id];
    expect(profile.rowCount).toBe(sample.rows);
    expect(profile.columnCount).toBe(sample.columns);
    expect(detectFormat(sample.file)).not.toBeNull();
  });

  it("customer churn: missing charges, repeated rows, a few non-numeric tenures", () => {
    const p = byId.churn;
    expect(p.duplicateRowCount).toBe(30);
    expect(column(p, "monthly_charges").missingCount).toBeGreaterThan(0);
    expect(column(p, "tenure_months").type).toBe("integer");
    expect(column(p, "tenure_months").conformingCount).toBeLessThan(column(p, "tenure_months").nonMissingCount);
    expect(column(p, "churned").type).toBe("boolean");
    expect(column(p, "contract").type).toBe("categorical");
  });

  it("sensor readings: blank readings and three short rows", () => {
    const p = byId.sensors;
    expect(p.source.delimiter).toBe("\t");
    expect(column(p, "humidity_pct").missingCount).toBeGreaterThan(0);
    expect(p.issues.find((i) => i.code === "short_rows")?.count).toBe(3);
    expect(column(p, "timestamp").type).toBe("date");
  });

  it("survey: mostly empty comments and some skipped age answers", () => {
    const p = byId.survey;
    const comment = column(p, "comment");
    expect(comment.missingCount).toBeGreaterThan(p.rowCount / 2);
    expect(column(p, "age_band").missingCount).toBeGreaterThan(0);
    expect(column(p, "would_recommend").type).toBe("boolean");
    expect(column(p, "satisfaction").type).toBe("integer");
  });
});
