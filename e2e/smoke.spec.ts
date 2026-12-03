import { writeFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const SMALL_CSV = path.join(__dirname, "fixtures", "small.csv");

/** The visually hidden file input behind the "Choose file" button. */
const fileInput = (page: Page) => page.locator('input[type="file"]');
/** The analysis status (first live region; the requirements form has its own). */
const status = (page: Page) => page.getByRole("status").first();
/** Our error alert. Next.js also renders an empty role="alert" route announcer. */
const alertWith = (page: Page, text: string) => page.getByRole("alert").filter({ hasText: text });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("analyzes a CSV in the worker and shows the profile", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => msg.type() === "error" && errors.push(msg.text()));
  page.on("pageerror", (error) => errors.push(error.message));

  await fileInput(page).setInputFiles(SMALL_CSV);

  await expect(status(page)).toHaveText("Analyzed small.csv: 4 rows, 4 columns.");

  const summary = page.getByRole("region", { name: "Dataset summary" });
  await expect(summary).toContainText("Rows4");
  await expect(summary).toContainText("Duplicate rows1");
  await expect(summary).toContainText("Missing cells2 (12.5%)");

  const table = page.getByRole("table", { name: "Profile of each column" });
  const typeOf = (column: string) =>
    table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: column, exact: true }) }).getByRole("cell").first();
  await expect(typeOf("id")).toHaveText("Integer");
  await expect(typeOf("score")).toHaveText("Decimal");
  await expect(typeOf("joined")).toHaveText("Date");

  expect(errors).toEqual([]);
});

test("Clear removes the profile and announces it", async ({ page }) => {
  await fileInput(page).setInputFiles(SMALL_CSV);
  await expect(page.getByRole("table")).toBeVisible();

  await page.getByRole("button", { name: "Clear" }).click();

  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Dataset summary" })).toHaveCount(0);
  await expect(status(page)).toHaveText("All cleared. Nothing from that file is kept.");
  await expect(page.getByRole("button", { name: "Clear" })).toHaveCount(0);
});

test("shows a safe message for invalid JSON", async ({ page }) => {
  await fileInput(page).setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('[{"a": SECRET_SENTINEL'),
  });
  await expect(alertWith(page, "not valid JSON")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("SECRET_SENTINEL");
});

test("rejects unsupported file types", async ({ page }) => {
  await fileInput(page).setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(alertWith(page, "can't read this type of file")).toBeVisible();
});

test("rejects files over 50 MB without analyzing them", async ({ page }, testInfo) => {
  // Playwright cannot pass in-memory files over 50 MB, so write one to disk.
  const bigFile = testInfo.outputPath("big.csv");
  writeFileSync(bigFile, Buffer.alloc(51 * 1024 * 1024, "a"));
  await fileInput(page).setInputFiles(bigFile);
  await expect(alertWith(page, "over the 50 MB limit")).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});

test("opens the file picker from the keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard flow is checked on desktop");
  const button = page.getByRole("button", { name: "Choose file" });
  for (let i = 0; i < 10 && !(await button.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(button).toBeFocused();

  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.press("Enter");
  await (await chooser).setFiles(SMALL_CSV);
  await expect(status(page)).toContainText("Analyzed small.csv");
});

test("page does not scroll horizontally with results shown", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await fileInput(page).setInputFiles(SMALL_CSV);
  await expect(page.getByRole("table")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("sends no requests off the page's origin while analyzing", async ({ page, baseURL }) => {
  const foreign: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(baseURL!) && !url.startsWith("blob:") && !url.startsWith("data:")) foreign.push(url);
  });
  await fileInput(page).setInputFiles(SMALL_CSV);
  await expect(status(page)).toContainText("Analyzed");
  expect(foreign).toEqual([]);
});
