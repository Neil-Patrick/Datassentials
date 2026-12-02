# Datassentials

Check a dataset in your browser. Datassentials profiles a file and tells you whether it fits your project. You load a CSV, TSV, or JSON file, say what you need from it, and get a verdict with a reason for every check. Your data never leaves your device.

**Live site:** _not deployed yet (placeholder)_

## What it does

1. **Load a file**: drop it, choose it, or try one of three sample datasets.
2. **Say what you need** (every field is optional):
   - a minimum number of rows
   - required columns
   - expected column types
   - the most missing values allowed, overall and per column
   - the biggest class imbalance you'll accept for a target column
   - whether duplicate rows are allowed
3. **Get a fit report**: the verdict is *Fits*, *Fits with warnings*, or *Does not fit*.
   - Each check shows what you asked for, what the file contains, and the result.
   - Status is always shown with an icon and a word, never by color alone.
4. **Read the dataset profile**: row, column, duplicate and missing-cell counts. Each column gets:
   - an inferred type
   - numeric statistics or a date range
   - its most common values
   - example values, plus examples of values that don't match the type
5. **Download the report** as Markdown or JSON.

## Privacy model

Your data never leaves your device. This is guaranteed by how the app is built, not just promised:

- **No server processing.** Files are read and analyzed entirely in the browser, in a Web Worker. The app has no API routes, no database, and no accounts.
- **No uploads.** No request carries file contents. The UI tests check that analyzing and exporting make no requests outside the site. Loading a sample fetches a static file from the site itself.
- **Nothing persisted.** There's no localStorage, IndexedDB, cookies, or URL parameters for data. **Clear** stops the worker and releases the dataset, the report, and the form.
- **No third-party scripts**, analytics, or error reporting.
- **Values are shown as text only**, never as HTML.
- **Exports are safe to open in spreadsheets.** In the Markdown export, values starting with `=`, `+`, `-`, `@`, a tab, or a carriage return get a leading `'`. The JSON export keeps values exact.

## Supported formats and limits

| | |
|---|---|
| Formats | CSV and TSV (the delimiter is detected among `,` `;` tab `\|`), and JSON as an array of objects |
| Size limit | 50 MB. Larger files get a clear message and aren't read. |
| Encoding | UTF-8 (a BOM is accepted) |
| JSON | Columns are the union of all keys, in the order first seen. A missing key counts as a missing value. Nested objects or arrays are kept as text and noted. |
| File structure | Blank and duplicate headers are renamed, short rows are padded, and long rows add columns. Each fix is reported as a file structure note. |

Speed depends on the device. As one measurement on the developer's machine in Chromium, a 45 MB CSV took about 6 seconds.

### Analysis rules

The rules are documented in the code, and every rule has unit tests.

- **Missing values** ([src/lib/missing.ts](src/lib/missing.ts)): a value is missing if it is empty, whitespace only, JSON `null`, or exactly one of `NA`, `na`, `N/A`, `n/a`, `null`, `NULL`, `Null`, `NaN` or `nan`. Matching is case-sensitive, so `Na` (sodium) stays a value.
- **Types** ([src/lib/infer.ts](src/lib/infer.ts)): integer, decimal, boolean (`true`/`false`/`yes`/`no`), date (ISO formats only), categorical, text, mixed, or empty.
  - A column gets a type when at least **95%** of its non-missing values match it.
  - `0` and `1` stay integers.
  - Slash dates like `01/02/2024` are treated as text, because they're ambiguous.
- **Statistics:**
  - The standard deviation is the sample standard deviation (n−1), which matches pandas.
  - The median is exact.
  - Duplicate rows follow pandas `duplicated().sum()` rules: missing values count as equal.
- **Exactness:** nothing is sampled or estimated. Every count covers the whole file.

## Sample data

The three samples in [public/samples/](public/samples/) are **synthetic**. Every value is made up by [scripts/generate-samples.mjs](scripts/generate-samples.mjs) from a fixed seed, so rerunning it produces identical files. The unit tests check each file against the description shown on the page.

```bash
node scripts/generate-samples.mjs
```

## Stack

- [Next.js](https://nextjs.org) 16 (App Router, Turbopack), React 19, TypeScript (strict)
- Tailwind CSS v4, with design tokens in [src/app/globals.css](src/app/globals.css); fonts self-hosted through `next/font`
- [Papa Parse](https://www.papaparse.com) for CSV and TSV, and the native `JSON.parse` for JSON
- Vitest for unit tests and Playwright for end-to-end tests
- Hosted on Vercel

## Getting started

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run test` | Unit tests (Vitest) for the analysis engine, parsing, requirements, export, and samples |
| `npm run test:ui` | End-to-end tests (Playwright, Chromium, desktop and Pixel 7) against a production build on port 3100 |

The first time you run the UI tests, install the browser with `npx playwright install chromium`. The UI tests include layout checks at 320–1440px (no sideways scroll, 44px touch targets), keyboard order and focus rings, reduced motion, and light and dark screenshots saved to `test-results/screenshots/`.

## Deploying

The app is a static page with no server code or environment variables, so it deploys to Vercel as a standard Next.js project:

1. Import the repository in Vercel. It detects Next.js automatically.
2. Deploy. No settings or secrets are needed.

## Project structure

```
src/
  app/          page, layout, design tokens (globals.css)
  components/   UI: drop zone, requirements form, fit report, profile, export
  content/      all UI text (copy.ts) and sample metadata
  hooks/        useAnalysisWorker: one worker per analysis
  lib/          analysis engine: pure TypeScript, no React
    parse/      CSV/TSV/JSON parsing and header and row normalization
  workers/      the Web Worker and its message types
e2e/            Playwright tests and fixtures
public/samples/ generated sample datasets
scripts/        sample generator
```

## Key decisions

- **Everything runs in the browser.** It's the simplest way to make the privacy promise true by construction: there's no server that could ever receive data.
- **Parsing runs in a Web Worker.** It keeps the page responsive on large files and shows progress. Each analysis gets a fresh worker, which is terminated on completion, on Clear, or when a new file is loaded. That's how cancelling and freeing memory work.
- **The engine is pure functions.** Rows go in and a profile and report come out, deterministic and independent of the UI. That makes every metric unit-testable in Node.
- **The fit check runs on the profile, not on the raw rows.** Once profiling is done, the dataset itself isn't kept around to evaluate requirements.
- **Exact over fast:**
  - Every count covers the whole file.
  - Duplicate detection uses a hash per row, then confirms matches with an exact comparison.
  - The per-cell code avoids string-keyed `Map` and `Set` lookups, which are slow in Chromium. Reworking those paths cut a 45 MB file from about 39 s to about 6 s on the developer's machine.
- **Explicit missing-value and type rules,** each defined in one place, with a documented threshold, so results are predictable and explainable.
- **Accessibility built in:**
  - semantic tables and fieldsets
  - full keyboard access, including the drop zone
  - status announced through live regions
  - 44px targets and WCAG AA contrast in light and dark
  - reduced motion respected
- **Design:** "The Exposure Record", dark-first with a light theme that follows your system. Your requirements are always in magenta and what the file contains stays neutral; hatching marks every place the data misses the target, so the verdict reads at a glance even without colour. Fonts (Barlow Condensed, Manrope, JetBrains Mono) are self-hosted, and all motion is CSS that stops under reduced motion. The full system is in [DESIGN.md](DESIGN.md).
