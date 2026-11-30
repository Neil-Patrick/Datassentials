import { describe, expect, it } from "vitest";
import { hashString, ValueCounter } from "@/lib/counter";

function countAll(values: string[], hash?: (v: string) => number) {
  const counter = new ValueCounter(hash);
  for (const v of values) counter.add(v);
  return counter;
}

describe("ValueCounter", () => {
  it("counts values and keeps first-seen order", () => {
    const c = countAll(["b", "a", "b", "c", "b", "a"]);
    expect(c.size).toBe(3);
    expect(c.keys()).toEqual(["b", "a", "c"]);
    expect([...c.entries()]).toEqual([
      ["b", 3],
      ["a", 2],
      ["c", 1],
    ]);
  });

  it("starts empty", () => {
    const c = new ValueCounter();
    expect(c.size).toBe(0);
    expect([...c.entries()]).toEqual([]);
  });

  it("treats values that differ only in whitespace or case as different", () => {
    expect(countAll(["a", "a ", "A", " a"]).size).toBe(4);
  });

  it("keeps Unicode values distinct and intact", () => {
    const c = countAll(["東京", "😀", "東京", "café", "café"]);
    expect([...c.entries()]).toEqual([
      ["東京", 2],
      ["😀", 1],
      ["café", 1],
      ["café", 1],
    ]);
  });

  it("stays exact when every value has the same hash", () => {
    const c = countAll(["x", "y", "x", "z", "y", "x"], () => 0);
    expect([...c.entries()]).toEqual([
      ["x", 3],
      ["y", 2],
      ["z", 1],
    ]);
  });

  it("stays exact when values collide in pairs", () => {
    const c = countAll(["aa", "ab", "ba", "bb", "aa", "bb"], (v) => v.charCodeAt(0));
    expect([...c.entries()]).toEqual([
      ["aa", 2],
      ["ab", 1],
      ["ba", 1],
      ["bb", 2],
    ]);
  });

  it("matches a Map on random data, with and without collisions", () => {
    let seed = 99;
    const rand = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
    const values = Array.from({ length: 5000 }, () => `v${Math.floor(rand() * 300)}`);
    const expected = new Map<string, number>();
    for (const v of values) expected.set(v, (expected.get(v) ?? 0) + 1);

    expect([...countAll(values).entries()]).toEqual([...expected]);
    expect([...countAll(values, (v) => v.length).entries()]).toEqual([...expected]);
  });
});

describe("hashString", () => {
  it("is deterministic and a small non-negative integer", () => {
    for (const v of ["", "a", "hello", "東京", "x".repeat(1000)]) {
      const h = hashString(v);
      expect(h).toBe(hashString(v));
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(2 ** 30);
    }
  });

  it("spreads similar values", () => {
    const hashes = new Set(Array.from({ length: 10_000 }, (_, i) => hashString(String(i))));
    expect(hashes.size).toBeGreaterThan(9_990);
  });
});
