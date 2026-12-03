import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const SMALL_CSV = path.join(__dirname, "fixtures", "small.csv");
const requirements = (page: Page) => page.getByRole("button", { name: /^(Set|Edit) requirements$/ });

/** Measures, inside the page, how long the loading bar stays on screen. */
async function watchBar(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __bar: { shown?: number; gone?: number } };
    w.__bar = {};
    new MutationObserver(() => {
      const bar = document.querySelector("progress");
      if (bar && w.__bar.shown === undefined) w.__bar.shown = performance.now();
      if (!bar && w.__bar.shown !== undefined && w.__bar.gone === undefined) w.__bar.gone = performance.now();
    }).observe(document.body, { subtree: true, childList: true });
  });
}
const barLifetime = (page: Page) =>
  page.evaluate(() => {
    const { shown, gone } = (window as unknown as { __bar: { shown?: number; gone?: number } }).__bar;
    return shown !== undefined && gone !== undefined ? gone - shown : null;
  });

test("an instant file still shows the loading bar filling to 100% before the results", async ({ page }) => {
  await page.goto("/");
  await watchBar(page);
  const bar = page.getByRole("progressbar", { name: "Analysis progress" });
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);

  await expect(bar).toBeVisible();
  // It climbs, and the results wait for it.
  await expect.poll(async () => Number(await bar.getAttribute("value"))).toBeGreaterThan(0.3);
  await expect(requirements(page)).toBeHidden();

  await expect(page.getByRole("status").first()).toContainText("Analyzed small.csv", { timeout: 5000 });
  await expect(bar).toHaveCount(0);
  await expect(requirements(page)).toBeVisible();
  // At least the one-second fill, and well under the 3s ceiling for a 4-row file.
  const lifetime = await barLifetime(page);
  expect(lifetime).toBeGreaterThanOrEqual(1000);
  expect(lifetime).toBeLessThan(3000);
});

test("with reduced motion the file still loads, and the bar is gone afterwards", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expect(page.getByRole("status").first()).toContainText("Analyzed small.csv");
  await expect(requirements(page)).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});
