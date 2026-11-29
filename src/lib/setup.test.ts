// Toolchain smoke test: Vitest runs and Papa Parse resolves in Node.
// Remove once real engine tests exist (step 4).
import Papa from "papaparse";
import { describe, expect, it } from "vitest";

describe("test setup", () => {
  it("parses a CSV string with Papa Parse", () => {
    const result = Papa.parse<string[]>("a,b\n1,2", { header: false });
    expect(result.errors).toEqual([]);
    expect(result.data).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});
