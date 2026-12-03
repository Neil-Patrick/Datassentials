import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";
import { expectLoaded, openRequirements, pick } from "./helpers";

// small.csv: 4 rows (1 duplicate), columns id, city, score, joined; 2 of 16 cells missing.
const SMALL_CSV = path.join(__dirname, "fixtures", "small.csv");

async function loadSmall(page: Page) {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expectLoaded(page);
  await openRequirements(page);
}

const checkFit = (page: Page) => page.getByRole("button", { name: "Check fit" }).click();
const report = (page: Page) => page.getByRole("region", { name: "Fit report" });
/** The verdict announcement (the analysis status comes first). */
const formStatus = (page: Page) => page.getByRole("status").nth(1);

test("reports Fits when every check passes", async ({ page }) => {
  await loadSmall(page);
  await page.getByLabel("Minimum number of rows").fill("3");
  await checkFit(page);

  await expect(formStatus(page)).toHaveText("Fit report: Fits. 1 passed, 0 warnings, 0 failed.");
  await expect(report(page)).toContainText("Fits");
  await expect(report(page).getByRole("listitem").filter({ hasText: "Pass: Minimum rows" })).toContainText(
    "4 rows meets the minimum of 3.",
  );
  const notChecked = report(page).getByRole("list").last();
  await expect(notChecked).toContainText("Duplicate rows");
  await expect(notChecked).not.toContainText("Minimum rows");
});

test("reports Does not fit with a reason for each failure", async ({ page }) => {
  await loadSmall(page);
  await page.getByLabel("Minimum number of rows").fill("10");
  await page.getByLabel("Not allowed").check();
  await checkFit(page);

  await expect(formStatus(page)).toHaveText("Fit report: Does not fit. 0 passed, 0 warnings, 2 failed.");
  await expect(report(page).getByText("Fail: Minimum rows")).toBeVisible();
  await expect(report(page)).toContainText("4 rows is below the minimum of 10.");
  await expect(report(page).getByText("Fail: Duplicate rows")).toBeVisible();
  await expect(report(page)).toContainText("1 row repeats an earlier row");
});

test("reports Fits with warnings for a case-insensitive column match", async ({ page }) => {
  await loadSmall(page);
  await page.getByLabel("Required columns").fill("City");
  await checkFit(page);
  await expect(formStatus(page)).toHaveText("Fit report: Fits with warnings. 0 passed, 1 warning, 0 failed.");
  await expect(report(page).getByText("Warning: Required column: City")).toBeVisible();
});

test("checks types, missing limits, and target balance together", async ({ page }) => {
  await loadSmall(page);
  await page.getByRole("button", { name: "Add expected type" }).click();
  await page.getByLabel("Column for expected type 1").fill("joined");
  await pick(page, "Expected type 1", "Date");
  await page.getByLabel("Maximum missing across all cells (%)").fill("12.5");
  await page.getByLabel("Maximum missing in any single column (%)").fill("20");
  await page.getByLabel("Target column").fill("city");
  await page.getByLabel("Maximum class imbalance ratio").fill("2");
  await checkFit(page);

  await expect(report(page).getByText("Pass: Type of joined")).toBeVisible();
  await expect(report(page).getByText("Pass: Missing values overall")).toBeVisible();
  await expect(report(page).getByText("Fail: Missing values per column")).toBeVisible();
  // city: Paris 2, Rome 1 -> ratio 2, plus 1 missing target value -> warn.
  await expect(report(page).getByText("Warning: Class balance of city")).toBeVisible();
  await expect(report(page)).toContainText("Does not fit");
});

test("removes the report when the form has errors, is emptied, or a new file loads", async ({ page }) => {
  await loadSmall(page);
  const minRows = page.getByLabel("Minimum number of rows");
  await minRows.fill("3");
  await checkFit(page);
  await expect(report(page)).toBeVisible();

  await openRequirements(page);
  await minRows.fill("x");
  await checkFit(page);
  await expect(report(page)).toHaveCount(0);

  await minRows.fill("3");
  await checkFit(page);
  await expect(report(page)).toBeVisible();
  await openRequirements(page);
  await minRows.fill("");
  await checkFit(page);
  await expect(report(page)).toHaveCount(0);

  await minRows.fill("3");
  await checkFit(page);
  await expect(report(page)).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expect(page.getByRole("status").first()).toContainText("Analyzed");
  await expect(report(page)).toHaveCount(0);
});

test("Clear removes the report", async ({ page }) => {
  await loadSmall(page);
  await page.getByLabel("Minimum number of rows").fill("3");
  await checkFit(page);
  await expect(report(page)).toBeVisible();
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(report(page)).toHaveCount(0);
});

test("shows each status as a word, with no icons", async ({ page }) => {
  await loadSmall(page);
  await page.getByLabel("Minimum number of rows").fill("3");
  await page.getByLabel("Required columns").fill("City\nnope");
  await checkFit(page);
  for (const word of ["Pass:", "Warning:", "Fail:"]) {
    await expect(report(page).getByText(word, { exact: false }).first()).toBeVisible();
  }
  // Words only: no status icons, no stamp.
  await expect(report(page).locator("svg")).toHaveCount(0);
  await expect(report(page)).not.toContainText(/Accepted|Rejected/i);
});

test("page does not scroll horizontally with a report shown", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await loadSmall(page);
  await page.getByLabel("Required columns").fill("a_very_long_column_name_that_does_not_exist_anywhere_in_the_file");
  await checkFit(page);
  await expect(report(page)).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("says what to do next for each verdict, using exact counts", async ({ page }) => {
  await loadSmall(page);
  const rows = page.getByLabel("Minimum number of rows");

  await rows.fill("3");
  await checkFit(page);
  await expect(report(page)).toContainText("Everything you asked for checks out.");

  // "City" only matches "city" ignoring case: one warning.
  await openRequirements(page);
  await rows.fill("");
  await page.getByLabel("Required columns").fill("City");
  await checkFit(page);
  await expect(report(page)).toContainText("It can work. Read the warning below first.");

  await openRequirements(page);
  await rows.fill("10");
  await page.getByLabel("Not allowed").check();
  await checkFit(page);
  await expect(report(page)).toContainText("Fix the 2 failed checks below before using this dataset.");
});
