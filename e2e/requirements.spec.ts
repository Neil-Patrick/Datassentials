import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SMALL_CSV = path.join(__dirname, "fixtures", "small.csv");

async function loadSmall(page: Page) {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expect(page.getByRole("heading", { name: "What do you need from this dataset?" })).toBeVisible();
}

const checkFit = (page: Page) => page.getByRole("button", { name: "Check fit" }).click();

test("shows the form only after a dataset is loaded", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Check fit" })).toHaveCount(0);
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expect(page.getByRole("button", { name: "Check fit" })).toBeVisible();
});

test("asks for at least one requirement when the form is empty", async ({ page }) => {
  await loadSmall(page);
  await checkFit(page);
  await expect(page.getByText("Add at least one requirement and we'll check the file against it.")).toBeVisible();
});

test("shows field errors and focuses the first one", async ({ page }) => {
  await loadSmall(page);
  const minRows = page.getByLabel("Minimum number of rows");
  const overall = page.getByLabel("Maximum missing across all cells (%)");
  await minRows.fill("1.5");
  await overall.fill("200");
  await checkFit(page);

  await expect(minRows).toHaveAttribute("aria-invalid", "true");
  await expect(minRows).toHaveAccessibleDescription(/Error: Enter a whole number\./);
  await expect(overall).toHaveAccessibleDescription(/Error: Enter 100 or less\./);
  await expect(minRows).toBeFocused();

  await minRows.fill("3");
  await overall.fill("50");
  await checkFit(page);
  await expect(minRows).not.toHaveAttribute("aria-invalid");
  await expect(page.getByText(/^Error:/)).toHaveCount(0);
});

test("requires the target column and ratio together", async ({ page }) => {
  await loadSmall(page);
  await page.getByLabel("Target column").fill("city");
  await checkFit(page);
  const ratio = page.getByLabel("Maximum class imbalance ratio");
  await expect(ratio).toHaveAccessibleDescription(/Error: Enter the maximum ratio\./);
  await expect(ratio).toBeFocused();
});

test("adds and removes expected type rows", async ({ page }) => {
  await loadSmall(page);
  await page.getByRole("button", { name: "Add expected type" }).click();
  await page.getByRole("button", { name: "Add expected type" }).click();
  await page.getByLabel("Column for expected type 1").fill("id");
  await page.getByLabel("Expected type 1", { exact: true }).selectOption("integer");
  await page.getByLabel("Column for expected type 2").fill("score");
  await checkFit(page);
  await expect(page.getByLabel("Expected type 2", { exact: true })).toHaveAccessibleDescription(/Error: Choose a type\./);

  await page.getByRole("button", { name: "Remove expected type 2" }).click();
  await expect(page.getByLabel("Column for expected type 2")).toHaveCount(0);
  await checkFit(page);
  await expect(page.getByText(/^Error:/)).toHaveCount(0);
});

test("suggests column names from the file", async ({ page }) => {
  await loadSmall(page);
  const listId = await page.getByLabel("Target column").getAttribute("list");
  const options = page.locator(`datalist[id="${listId}"] option`);
  await expect(options).toHaveCount(4);
  await expect(options.first()).toHaveAttribute("value", "id");
});

test("Clear resets the form", async ({ page }) => {
  await loadSmall(page);
  await page.getByLabel("Minimum number of rows").fill("abc");
  await checkFit(page);
  await page.getByRole("button", { name: "Clear" }).click();

  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expect(page.getByLabel("Minimum number of rows")).toHaveValue("");
  await expect(page.getByText(/^Error:/)).toHaveCount(0);
});

test("keeps the form when another file is loaded without Clear", async ({ page }) => {
  await loadSmall(page);
  await page.getByLabel("Minimum number of rows").fill("2");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expect(page.getByRole("status").first()).toContainText("Analyzed");
  await expect(page.getByLabel("Minimum number of rows")).toHaveValue("2");
});

test("page does not scroll horizontally with the form open", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await loadSmall(page);
  await page.getByRole("button", { name: "Add expected type" }).click();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
