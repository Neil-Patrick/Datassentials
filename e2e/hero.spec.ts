import path from "node:path";
import { expect, test } from "@playwright/test";

const SMALL_CSV = path.join(__dirname, "fixtures", "small.csv");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the hero states the promise, with one page heading", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Know if your data fits before you build on it.");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "How it works" })).toBeAttached();
  for (const step of ["Load a file", "Say what you need", "Get a verdict"]) {
    await expect(page.getByRole("heading", { level: 3, name: step })).toBeVisible();
  }
});

test("the example verdict states its counts in text and says it is an example", async ({ page }) => {
  const example = page.locator("figure");
  await expect(example).toContainText("Does not fit");
  await expect(example).toContainText("3 passed");
  await expect(example).toContainText("1 warning");
  await expect(example).toContainText("2 failed");
  await expect(example.locator("figcaption")).toHaveText(
    "Example: the customer churn sample checked against six requirements",
  );
});

test("Load a dataset opens the tool's file picker and analyzes the file", async ({ page }) => {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Load a dataset" }).click();
  await (await chooser).setFiles(SMALL_CSV);
  await expect(page.getByRole("status").first()).toContainText("Analyzed small.csv");
  // Focus moved to the tool's own Choose file button, in view.
  await expect(page.getByRole("button", { name: "Choose file" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Choose file" })).toBeInViewport();
});

test("Try a sample moves focus to the first sample, even after the samples fold away", async ({ page }) => {
  await page.getByRole("button", { name: "Try a sample", exact: true }).click();
  await expect(page.getByRole("button", { name: "Customer churn (CSV)" })).toBeFocused();

  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expect(page.getByRole("button", { name: "Check fit" })).toBeVisible();
  await page.getByRole("button", { name: "Try a sample", exact: true }).click();
  const first = page.getByRole("button", { name: "Customer churn (CSV)" });
  await expect(first).toBeFocused();
  await expect(first).toBeInViewport();
});
