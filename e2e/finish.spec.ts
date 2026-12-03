import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";
import { expectLoaded, openRequirements, openSamples } from "./helpers";

/** Fixes from the impeccable finish review, kept from regressing. */

const SMALL_CSV = path.join(__dirname, "fixtures", "small.csv");

async function load(page: Page) {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expectLoaded(page);
}

test("samples start folded, then fold away again after a load", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Customer churn (CSV)" })).toBeHidden();
  await openSamples(page);
  await expect(page.getByRole("button", { name: "Customer churn (CSV)" })).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expectLoaded(page);
  await expect(page.getByRole("button", { name: "Customer churn (CSV)" })).toBeHidden();

  await page.getByText("Try a sample instead").click();
  await page.getByRole("button", { name: "Customer churn (CSV)" }).click();
  await expect(page.getByRole("status").first()).toContainText("Analyzed customer_churn.csv");
});

test("the samples toggle works from the keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard test");
  await page.goto("/");
  const summary = page.locator("summary", { hasText: "No file handy? Try a sample" });
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Customer churn (CSV)" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Customer churn (CSV)" })).toBeFocused();
  await summary.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Customer churn (CSV)" })).toBeHidden();
});

test("on desktop Set requirements is in the first viewport after a load", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop layout");
  await page.setViewportSize({ width: 1440, height: 900 });
  await load(page);
  // The hero sits above the tool; "Load a dataset" scrolls the tool to the top.
  await page.locator("#load").evaluate((el) => el.scrollIntoView({ block: "start" }));
  const box = await page.getByRole("button", { name: "Set requirements" }).boundingBox();
  expect(box!.y + box!.height).toBeLessThan(900);
});

test("the user's own column name in a check is written in the spec colour", async ({ page }) => {
  await load(page);
  await openRequirements(page);
  await page.getByLabel("Required columns").fill("City");
  await page.getByRole("button", { name: "Check fit" }).click();
  const report = page.getByRole("region", { name: "Fit report" });
  // Screen readers still hear the whole label in one piece.
  await expect(report.getByText("Warning: Required column: City")).toBeVisible();
  const [nameColor, reqColor] = await report.getByText("City", { exact: true }).first().evaluate((el) => [
    getComputedStyle(el).color,
    (() => {
      const probe = document.createElement("span");
      probe.style.color = "var(--color-spec)";
      document.body.append(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    })(),
  ]);
  expect(nameColor).toBe(reqColor);
});

test("the folded sample toggle shows whether it is open", async ({ page }) => {
  await load(page);
  const summary = page.locator("summary", { hasText: "Try a sample instead" });
  const marker = summary.locator("svg");
  const closed = await marker.evaluate((el) => getComputedStyle(el).rotate);
  await summary.click();
  // The turn is animated; wait for it to settle.
  await expect.poll(() => marker.evaluate((el) => getComputedStyle(el).rotate)).toBe("90deg");
  expect(closed).not.toBe("90deg");
});

test("form groups have headings, but a single field has none", async ({ page }) => {
  await load(page);
  await openRequirements(page);
  const form = page.getByRole("dialog").locator("form:not([method])");
  await expect(form.locator("legend", { hasText: "Missing values" })).toBeVisible();
  await expect(form.locator("legend", { hasText: /^Size$/ })).toHaveCount(0);
  await expect(page.getByLabel("Minimum number of rows")).toBeVisible();
});

test("the column table says it scrolls only when it does", async ({ page }) => {
  await load(page);
  const hint = page.getByText("Scroll sideways to see all columns.");
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(hint).toBeVisible();
  await expect(page.getByRole("region", { name: "Column profile table, scrolls horizontally" })).toHaveAttribute(
    "aria-describedby",
    /.+/,
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(hint).toHaveCount(0);
});

test("after a load, the requirements section explains the step; the report appears only after a check", async ({ page }) => {
  await page.goto("/");
  const section = page.getByRole("region", { name: "Set requirements" });
  // Nothing to check before a file is in.
  await expect(section).toHaveCount(0);
  await load(page);
  await expect(section).toContainText("Every field is optional.");
  await expect(section.getByRole("button", { name: "Set requirements" })).toBeVisible();
  // No report, placeholder or export until requirements are checked.
  await expect(page.getByRole("region", { name: "Fit report" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Export" })).toHaveCount(0);
  await openRequirements(page);
  await page.getByLabel("Minimum number of rows").fill("1");
  await page.getByRole("button", { name: "Check fit" }).click();
  await expect(page.getByRole("region", { name: "Fit report" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Export" })).toBeVisible();
  await expect(section.getByRole("button", { name: "Edit requirements" })).toBeVisible();
});

test("the report sits above the dataset summary, in one column, and nothing sticks", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await load(page);
  await openRequirements(page);
  await page.getByLabel("Minimum number of rows").fill("10");
  await page.getByRole("button", { name: "Check fit" }).click();
  const report = page.getByRole("region", { name: "Fit report" });
  const summary = page.getByRole("region", { name: "Dataset summary" });
  const [r, d, l] = await Promise.all([report.boundingBox(), summary.boundingBox(), page.locator("#load").boundingBox()]);
  expect(r!.y + r!.height).toBeLessThanOrEqual(d!.y);
  // One column: the report starts below the load panel, not beside it.
  expect(r!.y).toBeGreaterThanOrEqual(l!.y + l!.height);
  // Only a table's own first column may stick (inside its scroll container).
  const sticky = await page.evaluate(() =>
    [...document.querySelectorAll("main *")].filter(
      (el) => getComputedStyle(el).position === "sticky" && !el.closest("table"),
    ).length,
  );
  expect(sticky).toBe(0);
});
