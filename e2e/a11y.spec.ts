import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";
import { expectLoaded, openRequirements } from "./helpers";

const SMALL_CSV = path.join(__dirname, "fixtures", "small.csv");
const STALE = /changed the requirements since this report/;

async function load(page: Page) {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expectLoaded(page);
}

/** Dispatch a synthetic file drag event on the element matched by selector; returns whether it was handled. */
function dispatchFileDrag(page: Page, selector: string, type: "dragover" | "drop") {
  return page.evaluate(
    ([sel, eventType]) => {
      const data = new DataTransfer();
      data.items.add(new File(["a,b\n1,2\n"], "dropped.csv", { type: "text/csv" }));
      const event = new DragEvent(eventType, { dataTransfer: data, bubbles: true, cancelable: true });
      document.querySelector(sel)!.dispatchEvent(event);
      return event.defaultPrevented;
    },
    [selector, type] as const,
  );
}

test("flags the report as out of date after the requirements change", async ({ page }) => {
  await load(page);
  await openRequirements(page);
  const rows = page.getByLabel("Minimum number of rows");
  await rows.fill("10");
  await page.getByRole("button", { name: "Check fit" }).click();
  const report = page.getByRole("region", { name: "Fit report" });
  await expect(report).toContainText("Does not fit");
  await expect(report.getByText(STALE)).toHaveCount(0);

  // Editing in the popup marks the report behind it as out of date.
  await openRequirements(page);
  await rows.fill("3");
  await expect(report.getByText(STALE)).toBeVisible();
  // Changing it back to what was checked clears the note again.
  await rows.fill("10");
  await expect(report.getByText(STALE)).toHaveCount(0);

  await rows.fill("3");
  await page.getByRole("button", { name: "Check fit" }).click();
  await expect(report).toContainText("Fits");
  await expect(report.getByText(STALE)).toHaveCount(0);
});

test("Clear moves keyboard focus to Choose file", async ({ page }) => {
  await load(page);
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByRole("button", { name: "Choose file" })).toBeFocused();
});

test("a file dropped outside the drop area is refused, not opened", async ({ page }) => {
  await load(page);
  const url = page.url();
  expect(await dispatchFileDrag(page, "header", "dragover")).toBe(true);
  expect(await dispatchFileDrag(page, "header", "drop")).toBe(true);
  expect(page.url()).toBe(url);
  // The loaded dataset is untouched.
  await expect(page.getByRole("status").first()).toContainText("small.csv");
});

test("a file dropped on the drop area is analyzed", async ({ page }) => {
  await page.goto("/");
  const zone = "#load";
  await expect(page.locator(zone)).toContainText("Load a dataset");
  expect(await dispatchFileDrag(page, zone, "dragover")).toBe(true);
  expect(await dispatchFileDrag(page, zone, "drop")).toBe(true);
  await expect(page.getByRole("status").first()).toContainText("Analyzed dropped.csv: 1 row, 2 columns.");
});
