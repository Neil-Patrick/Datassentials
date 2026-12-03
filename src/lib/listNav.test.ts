import { describe, expect, it } from "vitest";
import { edgeEnabled, nextEnabled, typeahead } from "./listNav";

// Bar, Part-to-whole, Pie (disabled), Histogram, Line (disabled), Scatter, Pivot
const labels = ["Bar chart", "Part-to-whole bar", "Pie chart", "Histogram", "Line over time", "Scatter plot", "Pivot table"];
const disabled = [false, false, true, false, true, false, false];

describe("nextEnabled", () => {
  it("skips disabled options both ways", () => {
    expect(nextEnabled(disabled, 1, 1)).toBe(3);
    expect(nextEnabled(disabled, 3, -1)).toBe(1);
    expect(nextEnabled(disabled, 3, 1)).toBe(5);
  });

  it("stays put at the ends", () => {
    expect(nextEnabled(disabled, 6, 1)).toBe(6);
    expect(nextEnabled(disabled, 0, -1)).toBe(0);
  });

  it("starts from before the list (-1) to reach the first enabled option", () => {
    expect(nextEnabled([true, false], -1, 1)).toBe(1);
  });
});

describe("edgeEnabled", () => {
  it("finds the first and last enabled options", () => {
    expect(edgeEnabled([true, false, false, true], "first")).toBe(1);
    expect(edgeEnabled([true, false, false, true], "last")).toBe(2);
    expect(edgeEnabled([true, true], "first")).toBe(-1);
  });
});

describe("typeahead", () => {
  it("finds the next option starting with a letter, ignoring case and wrapping", () => {
    expect(typeahead(labels, disabled, "s", 0)).toBe(5);
    expect(typeahead(labels, disabled, "B", 3)).toBe(0);
  });

  it("cycles through matches when the same letter is typed again", () => {
    // P: Part-to-whole (1), Pie is disabled, then Pivot (6), then back to 1.
    expect(typeahead(labels, disabled, "p", 0)).toBe(1);
    expect(typeahead(labels, disabled, "p", 1)).toBe(6);
    expect(typeahead(labels, disabled, "p", 6)).toBe(1);
  });

  it("matches longer prefixes from the current option", () => {
    expect(typeahead(labels, disabled, "piv", 1)).toBe(6);
    expect(typeahead(labels, disabled, "part", 1)).toBe(1);
  });

  it("never lands on a disabled option, and returns -1 when nothing matches", () => {
    expect(typeahead(labels, disabled, "pie", 0)).toBe(-1);
    expect(typeahead(labels, disabled, "x", 0)).toBe(-1);
    expect(typeahead(labels, disabled, "", 0)).toBe(-1);
  });
});
