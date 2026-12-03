import type { CSSProperties } from "react";

/**
 * Props that make an element rise in as it scrolls into view (see
 * RevealOnScroll.tsx). `index` staggers it 80ms per step after its
 * neighbours; `offset` changes how far below its place it starts (24px).
 * A plain helper, so server components can use it too.
 */
export function reveal(index = 0, offset?: string) {
  return {
    "data-reveal": "",
    style: { "--reveal-i": index, ...(offset ? { "--reveal-y": offset } : {}) } as CSSProperties,
  };
}
