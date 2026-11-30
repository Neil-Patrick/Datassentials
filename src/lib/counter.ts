/**
 * Exact count of string values, keyed by our own hash.
 *
 * Why not Map<string, number>: in Chromium, the first time each freshly
 * parsed string is used as a Map key is very slow (measured ~6x slower over
 * a 935k-row column than this approach). Here the Map key is a small
 * integer hash; values that share a hash are told apart with ===, so
 * counts are always exact.
 */
export class ValueCounter {
  /** hash -> index into values, or several indices on a collision */
  private readonly buckets = new Map<number, number | number[]>();
  private readonly values: string[] = [];
  private readonly counts: number[] = [];

  constructor(private readonly hash: (value: string) => number = hashString) {}

  add(value: string): void {
    const h = this.hash(value);
    const bucket = this.buckets.get(h);
    if (bucket === undefined) {
      this.buckets.set(h, this.push(value));
    } else if (typeof bucket === "number") {
      if (this.values[bucket] === value) this.counts[bucket]++;
      else this.buckets.set(h, [bucket, this.push(value)]);
    } else {
      for (const index of bucket) {
        if (this.values[index] === value) {
          this.counts[index]++;
          return;
        }
      }
      bucket.push(this.push(value));
    }
  }

  /** Number of distinct values. */
  get size(): number {
    return this.values.length;
  }

  /** Distinct values in first-seen order. */
  keys(): readonly string[] {
    return this.values;
  }

  /** [value, count] pairs in first-seen order. */
  *entries(): IterableIterator<[string, number]> {
    for (let i = 0; i < this.values.length; i++) yield [this.values[i], this.counts[i]];
  }

  private push(value: string): number {
    this.values.push(value);
    this.counts.push(1);
    return this.values.length - 1;
  }
}

/**
 * FNV-1a over UTF-16 code units, masked to 30 bits so it stays a small
 * integer (cheap as a Map key in every engine).
 */
export function hashString(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return h & 0x3fffffff;
}
