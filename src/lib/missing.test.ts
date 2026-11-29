import { describe, expect, it } from "vitest";
import { isMissing, MISSING_TOKENS } from "@/lib/missing";

describe("isMissing", () => {
  it.each([
    ["empty string", ""],
    ["spaces", "   "],
    ["tab", "\t"],
    ["newline", "\n"],
    ["non-breaking space", " "],
    ["padded token", " NA "],
  ])("treats %s as missing", (_label, value) => {
    expect(isMissing(value)).toBe(true);
  });

  it.each(MISSING_TOKENS.map((t) => [t]))("treats token %j as missing", (token) => {
    expect(isMissing(token)).toBe(true);
  });

  it("treats null, undefined, and NaN as missing", () => {
    expect(isMissing(null)).toBe(true);
    expect(isMissing(undefined)).toBe(true);
    expect(isMissing(Number.NaN)).toBe(true);
  });

  it.each([
    ["sodium symbol", "Na"],
    ["odd-case token", "nA"],
    ["mixed-case nan", "NAN"],
    ["none", "none"],
    ["None", "None"],
    ["zero string", "0"],
    ["false string", "false"],
    ["dash", "-"],
    ["question mark", "?"],
    ["Excel error", "#N/A"],
    ["token inside text", "NA value"],
  ])("keeps %s as a value", (_label, value) => {
    expect(isMissing(value)).toBe(false);
  });

  it("keeps JSON primitives that are falsy but present", () => {
    expect(isMissing(0)).toBe(false);
    expect(isMissing(-0)).toBe(false);
    expect(isMissing(false)).toBe(false);
  });

  it("keeps Unicode values", () => {
    expect(isMissing("東京")).toBe(false);
    expect(isMissing("😀")).toBe(false);
  });
});
