/** One cell of the 3×3 sheet, in the 64-unit viewBox. */
const CELL = 15;
const AT = [5, 24.5, 44];

type Line = [x1: number, y1: number, x2: number, y2: number];

/**
 * 45° hatch lines across one cell, clipped to its square. `dir` 1 runs
 * bottom-left to top-right, -1 the other way; both together cross-hatch.
 * Slivers in the corners are dropped (the cell's rounded outline covers them).
 */
function hatch(x: number, y: number, dir: 1 | -1, step = 4.5): Line[] {
  const s = CELL;
  const lines: Line[] = [];
  for (let c = step / 2; c < 2 * s; c += step) {
    const u1 = Math.max(0, c - s);
    const u2 = Math.min(s, c);
    if (u2 - u1 < 2.5) continue;
    lines.push(
      dir === 1
        ? [x + u1, y + c - u1, x + u2, y + c - u2]
        : [x + s - u1, y + c - u1, x + s - u2, y + c - u2],
    );
  }
  return lines;
}

const [, , col3] = AT;
const WARN_LINES = hatch(col3, AT[1], 1);
const FAIL_LINES = [...hatch(col3, AT[2], 1, 4.5), ...hatch(col3, AT[2], -1, 4.5)];

function Lines({ lines, width }: { lines: Line[]; width: number }) {
  return lines.map(([x1, y1, x2, y2]) => (
    <line key={`${x1}-${y1}-${x2}`} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={width} />
  ));
}

/** A cell's outline, inset by half the stroke so it sits inside the square. */
function Outline({ x, y }: { x: number; y: number }) {
  return <rect x={x + 1} y={y + 1} width={CELL - 2} height={CELL - 2} rx={2.5} strokeWidth={2} />;
}

/**
 * The Datassentials mark, "checked sheet": a 3×3 data grid whose last column
 * is the verdict, in the fit report's own language: solid magenta for fit,
 * hatched for warning, cross-hatched for not fit. The grid is the current
 * text colour (ink), the verdicts the accent. Decorative: the wordmark beside
 * it carries the name. Parts are marked (data-logo-cell, data-logo-verdict)
 * so the loading screen can draw them in turn. Drawn in Figma (page "Logo").
 */
export function Logo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={`shrink-0 ${className}`} aria-hidden="true" focusable="false">
      <g stroke="currentColor">
        {AT.flatMap((y, row) =>
          AT.slice(0, 2).map((x, col) => (
            <g key={`${row}-${col}`} data-logo-cell={row * 2 + col}>
              <Outline x={x} y={y} />
            </g>
          )),
        )}
      </g>
      <g className="text-accent">
        <rect data-logo-verdict="pass" x={col3} y={AT[0]} width={CELL} height={CELL} rx={3} fill="currentColor" />
        <g data-logo-verdict="warn" stroke="currentColor">
          <Lines lines={WARN_LINES} width={2} />
          <Outline x={col3} y={AT[1]} />
        </g>
        <g data-logo-verdict="fail" stroke="currentColor">
          <Lines lines={FAIL_LINES} width={1.6} />
          <Outline x={col3} y={AT[2]} />
        </g>
      </g>
    </svg>
  );
}
