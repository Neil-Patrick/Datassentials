import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";
import { expectLoaded, openRequirements, pick } from "./helpers";

const SMALL_CSV = path.join(__dirname, "fixtures", "small.csv");

async function loadSmall(page: Page) {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expectLoaded(page);
  await openRequirements(page);
}

const checkFit = (page: Page) => page.getByRole("button", { name: "Check fit" }).click();

test("shows the Set requirements button only after a dataset is loaded", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Set requirements" })).toHaveCount(0);
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expect(page.getByRole("button", { name: "Set requirements" })).toBeVisible();
  // The form itself waits in the closed popup.
  await expect(page.getByRole("button", { name: "Check fit" })).toBeHidden();
});

test("the popup is a modal dialog: opens on the first field, Esc closes it and keeps the entries", async ({ page }) => {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  const open = page.getByRole("button", { name: "Set requirements" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "What do you need from this dataset?" });
  await expect(dialog).toBeVisible();
  const minRows = dialog.getByLabel("Minimum number of rows");
  await expect(minRows).toBeFocused();
  await minRows.fill("7");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  await open.click();
  await expect(minRows).toHaveValue("7");

  // The Close button closes it too.
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
});

test("a valid check closes the popup, announces the verdict and moves focus to the report", async ({ page }) => {
  await loadSmall(page);
  await page.getByLabel("Minimum number of rows").fill("3");
  await checkFit(page);
  await expect(page.getByRole("dialog")).toBeHidden();
  const report = page.getByRole("region", { name: "Fit report" });
  await expect(report.getByRole("heading", { level: 2 })).toBeFocused();
  await expect(page.getByRole("status").nth(1)).toHaveText("Fit report: Fits. 1 passed, 0 warnings, 0 failed.");
  // Reopening is now "Edit requirements".
  await expect(page.getByRole("button", { name: "Edit requirements" })).toBeVisible();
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
  await pick(page, "Expected type 1", "Integer");
  await page.getByLabel("Column for expected type 2").fill("score");
  await checkFit(page);
  await expect(page.getByRole("combobox", { name: "Expected type 2", exact: true })).toHaveAccessibleDescription(/Error: Choose a type\./);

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
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Clear" }).click();

  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expectLoaded(page);
  await openRequirements(page);
  await expect(page.getByLabel("Minimum number of rows")).toHaveValue("");
  await expect(page.getByText(/^Error:/)).toHaveCount(0);
});

test("keeps the form when another file is loaded without Clear", async ({ page }) => {
  await loadSmall(page);
  await page.getByLabel("Minimum number of rows").fill("2");
  await page.keyboard.press("Escape");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expect(page.getByRole("status").first()).toContainText("Analyzed");
  await openRequirements(page);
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

test("a dropdown in the popup opens on top, unclipped, and Escape closes only the list", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard test");
  await loadSmall(page);
  await page.getByRole("button", { name: "Add expected type" }).click();
  const combo = page.getByRole("combobox", { name: "Expected type 1", exact: true });
  await combo.focus();
  await page.keyboard.press("Enter");
  const list = page.getByRole("listbox", { name: "Expected type 1", exact: true });
  await expect(list).toBeVisible();
  // Fully on screen, and nothing (such as the popup's scrolling body) covers it.
  const box = (await list.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  const onTop = await list.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.bottom - 8);
    return el.contains(hit);
  });
  expect(onTop).toBe(true);

  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(combo).toHaveText("Integer");
  await page.keyboard.press("Enter");
  await expect(list).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(combo).toBeFocused();
});

test("an empty dropdown choice is a muted prompt, not magenta", async ({ page }) => {
  await loadSmall(page);
  await page.getByRole("button", { name: "Add expected type" }).click();
  const combo = page.getByRole("combobox", { name: "Expected type 1", exact: true });
  const ink = () => combo.evaluate((el) => getComputedStyle(el).color);
  const muted = await ink();
  await pick(page, "Expected type 1", "Integer");
  expect(await ink()).not.toBe(muted);
});
