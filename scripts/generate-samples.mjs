// Generates the sample datasets in public/samples/.
//
// Every value is synthetic: made up by this script from a fixed random seed,
// so the files are identical on every run and contain no real people,
// customers, places of business, or measurements.
//
// Run from the project root:  node scripts/generate-samples.mjs
// After changing it, update the row counts in src/content/samples.ts
// (the unit test in samples.test.ts checks they match).

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = join(import.meta.dirname, "..", "public", "samples");

/** mulberry32: small, fast, deterministic PRNG. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (r, lo, hi) => lo + r() * (hi - lo);
const int = (r, lo, hi) => Math.floor(between(r, lo, hi + 1));
const pick = (r, items) => items[Math.floor(r() * items.length)];
/** Pick from [value, weight] pairs. */
function weighted(r, pairs) {
  const total = pairs.reduce((sum, [, w]) => sum + w, 0);
  let x = r() * total;
  for (const [value, w] of pairs) {
    x -= w;
    if (x < 0) return value;
  }
  return pairs[pairs.length - 1][0];
}
const pad = (n) => String(n).padStart(2, "0");
const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const DAY = 86_400_000;

// ---------------------------------------------------------------------------
// 1. customer_churn.csv: a subscription customer list with a churn label.
//    Planted issues: missing monthly charges (~7%), a few non-numeric tenure
//    values ("n.a."), and 30 exact duplicate rows.
// ---------------------------------------------------------------------------
function customerChurn() {
  const r = rng(20261201);
  const header = [
    "customer_id",
    "signup_date",
    "contract",
    "tenure_months",
    "monthly_charges",
    "total_charges",
    "support_tickets",
    "churned",
  ];
  const start = Date.UTC(2021, 0, 1);
  const rows = [];
  for (let i = 0; i < 2000; i++) {
    const contract = weighted(r, [
      ["Month-to-month", 55],
      ["One year", 25],
      ["Two year", 20],
    ]);
    const tenure = contract === "Month-to-month" ? int(r, 1, 36) : int(r, 6, 72);
    const monthly = Math.round(between(r, 18.25, 118.75) * 20) / 20;
    const missingCharges = r() < 0.07;
    const tickets = weighted(r, [[0, 40], [1, 25], [2, 15], [3, 10], [4, 5], [5, 3], [7, 1], [9, 1]]);
    const churnOdds = (contract === "Month-to-month" ? 0.38 : 0.1) + tickets * 0.03;
    rows.push([
      String(10001 + i),
      isoDate(start + int(r, 0, 1460) * DAY),
      contract,
      i % 167 === 83 ? "n.a." : String(tenure),
      missingCharges ? "" : monthly.toFixed(2),
      missingCharges ? "" : (monthly * tenure).toFixed(2),
      String(tickets),
      r() < churnOdds ? "Yes" : "No",
    ]);
  }
  // Exact duplicates of earlier rows, inserted at random positions.
  for (let d = 0; d < 30; d++) {
    const copy = rows[int(r, 0, rows.length - 1)].slice();
    rows.splice(int(r, 0, rows.length), 0, copy);
  }
  const csv = [header, ...rows]
    .map((cells) => cells.map((c) => (/[",\n]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c)).join(","))
    .join("\n");
  return { file: "customer_churn.csv", text: csv + "\n", rows: rows.length };
}

// ---------------------------------------------------------------------------
// 2. sensor_readings.tsv: ten-minute readings from five sensors.
//    Planted issues: some humidity values recorded as "NA", and 3 rows cut
//    short (they become file structure notes).
// ---------------------------------------------------------------------------
function sensorReadings() {
  const r = rng(424242);
  const header = ["timestamp", "sensor_id", "temperature_c", "humidity_pct", "battery_v", "status"];
  const start = Date.UTC(2024, 5, 1);
  const sensors = ["S-01", "S-02", "S-03", "S-04", "S-05"];
  const rows = [];
  for (let i = 0; i < 1500; i++) {
    const t = new Date(start + Math.floor(i / sensors.length) * 600_000);
    const stamp = `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}T${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:00Z`;
    const sensor = sensors[i % sensors.length];
    const hour = t.getUTCHours() + t.getUTCMinutes() / 60;
    const temp = 19 + 4 * Math.sin(((hour - 9) / 24) * 2 * Math.PI) + between(r, -0.6, 0.6);
    const humidity = 55 - (temp - 19) * 2.5 + between(r, -4, 4);
    const battery = 3.7 - (i / 1500) * 0.35 + between(r, -0.02, 0.02);
    const status = weighted(r, [["ok", 94], ["warning", 5], ["fault", 1]]);
    const row = [stamp, sensor, temp.toFixed(2), r() < 0.02 ? "NA" : humidity.toFixed(1), battery.toFixed(3), status];
    rows.push([400, 901, 1377].includes(i) ? row.slice(0, 4) : row);
  }
  const tsv = [header, ...rows].map((cells) => cells.join("\t")).join("\n");
  return { file: "sensor_readings.tsv", text: tsv + "\n", rows: rows.length };
}

// ---------------------------------------------------------------------------
// 3. survey_responses.json: answers to a short satisfaction survey.
//    Planted issues: most comments are null, some records leave out
//    age_band entirely, and the 1-5 score is a good target to balance-check.
// ---------------------------------------------------------------------------
function surveyResponses() {
  const r = rng(777);
  const countries = ["Brazil", "Canada", "France", "India", "Japan", "Kenya", "Mexico", "Philippines", "Spain", "Vietnam"];
  const bands = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
  const comments = [
    "Setup was quicker than I expected.",
    "The monthly report is hard to find.",
    "Support answered within a day.",
    "I would like an export to spreadsheets.",
    "Too many emails.",
    "Works well on my phone.",
    "Pricing page was confusing.",
    "Great, no complaints.",
  ];
  const start = Date.UTC(2025, 2, 1);
  const records = [];
  for (let i = 0; i < 400; i++) {
    const satisfaction = weighted(r, [[1, 6], [2, 9], [3, 20], [4, 38], [5, 27]]);
    const record = {
      respondent: 5001 + i,
      submitted: isoDate(start + int(r, 0, 60) * DAY),
      country: pick(r, countries),
      age_band: pick(r, bands),
      satisfaction,
      would_recommend: satisfaction >= 4 ? r() < 0.9 : r() < 0.2,
      comment: r() < 0.3 ? pick(r, comments) : null,
    };
    if (r() < 0.05) delete record.age_band;
    records.push(record);
  }
  return { file: "survey_responses.json", text: JSON.stringify(records, null, 2) + "\n", rows: records.length };
}

mkdirSync(OUT, { recursive: true });
for (const sample of [customerChurn(), sensorReadings(), surveyResponses()]) {
  writeFileSync(join(OUT, sample.file), sample.text);
  console.log(`${sample.file}: ${sample.rows} rows, ${(Buffer.byteLength(sample.text) / 1024).toFixed(1)} KB`);
}
