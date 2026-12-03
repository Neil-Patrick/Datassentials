import path from "node:path";
import { expect, test } from "@playwright/test";
import { expectLoaded, openRequirements } from "./helpers";

// The data visuals are decorative twins of numbers printed beside them:
// they must match those numbers and stay hidden from screen readers.

const SMALL_CSV = path.join(__dirname, "fixtures", "small.csv");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expectLoaded(page);
});

test("the verdict meter splits by the same counts as the summary", async ({ page }) => {
  await openRequirements(page);
  await page.getByLabel("Minimum number of rows").fill("10");
  await page.getByLabel("Required columns").fill("City");
  await page.getByLabel("Maximum missing across all cells (%)").fill("20");
  await page.getByLabel("Not allowed").check();
  await page.getByRole("button", { name: "Check fit" }).click();
  const report = page.getByRole("region", { name: "Fit report" });
  await expect(report).toContainText("1 passed, 1 warning, 2 failed");

  const meter = report.locator('[aria-hidden="true"]:has(> [data-status])');
  const blocks = await meter.locator("[data-status]").evaluateAll((els) =>
    els.map((el) => [el.getAttribute("data-status"), getComputedStyle(el).flexGrow]),
  );
  expect(blocks).toEqual([
    ["pass", "1"],
    ["warn", "1"],
    ["fail", "2"],
  ]);
  // Warn and fail are hatched, so the meter reads without colour.
  const images = await meter.locator('[data-status="warn"], [data-status="fail"]').evaluateAll((els) =>
    els.map((el) => getComputedStyle(el).backgroundImage),
  );
  for (const image of images) expect(image).toContain("repeating-linear-gradient");

  // The check table hatches off-target results too: one mark per warn or fail row, none for pass.
  const marks = await report.locator("[data-hatch]").evaluateAll((els) => els.map((el) => el.getAttribute("data-hatch")));
  expect(marks.sort()).toEqual(["fail", "fail", "warn"]);
});

test("profile visuals: stat tiles, type badges, missing bars", async ({ page }) => {
  const summary = page.getByRole("region", { name: "Dataset summary" });
  await expect(summary).toContainText("Rows4");
  await expect(summary).toContainText("Missing cells2 (12.5%)");

  // city is missing 1 of 4 values: its bar fills a quarter of the track.
  const table = page.getByRole("table", { name: "Profile of each column" });
  const cityRow = table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "city", exact: true }) });
  const ratio = await cityRow.locator('[aria-hidden="true"]').first().evaluate((track) => {
    const fill = track.firstElementChild as HTMLElement;
    return fill.getBoundingClientRect().width / track.getBoundingClientRect().width;
  });
  expect(ratio).toBeCloseTo(0.25, 1);

  // A column with nothing missing has an empty track.
  const idRow = table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "id", exact: true }) });
  await expect(idRow.locator('[aria-hidden="true"]').first().locator("span")).toHaveCount(0);
});
