import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const opacity = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => getComputedStyle(el).opacity);

test("sections below the fold wait, then rise in when scrolled to", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-reveal-ready", "");
  const faq = "#faq";
  expect(await opacity(page, faq)).toBe("0");
  await page.locator(faq).scrollIntoViewIfNeeded();
  await expect.poll(() => opacity(page, faq)).toBe("1");
  await expect(page.locator(faq)).toHaveAttribute("data-revealed", "");
});

test("FAQ rows rise in one after another", async ({ page }) => {
  await page.goto("/");
  const rows = page.locator("details[data-reveal]");
  await rows.last().scrollIntoViewIfNeeded();
  await expect(rows.last()).toHaveAttribute("data-revealed", "");
  const delays = await rows.evaluateAll((els) => els.map((row) => parseFloat(getComputedStyle(row).transitionDelay)));
  expect(delays.length).toBeGreaterThan(2);
  for (let i = 1; i < delays.length; i++) expect(delays[i]).toBeGreaterThan(delays[i - 1]);
});

test("what is on screen at load is never hidden", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-reveal-ready", "");
  const hidden = await page.locator("[data-reveal]").evaluateAll((els) =>
    els
      .filter((el) => {
        const box = el.getBoundingClientRect();
        return box.top < window.innerHeight && box.bottom > 0;
      })
      .filter((el) => !el.hasAttribute("data-revealed")).length,
  );
  expect(hidden).toBe(0);
});

test("scrolling through the page reveals every section", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-reveal-ready", "");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 300) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await page.waitForTimeout(50);
  }
  await expect
    .poll(() => page.locator("[data-reveal]:not([data-revealed])").count())
    .toBe(0);
});

test("with reduced motion nothing is ever hidden", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-reveal-ready", "");
  const faded = await page
    .locator("[data-reveal]")
    .evaluateAll((els) => els.filter((el) => getComputedStyle(el).opacity !== "1" || getComputedStyle(el).translate !== "none").length);
  expect(faded).toBe(0);
});

test("the hero's Load a dataset lands on the panel's settled place", async ({ page }) => {
  await page.goto("/");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Load a dataset" }).click(),
  ]);
  expect(chooser).toBeTruthy();
  await expect.poll(() => opacity(page, "#load")).toBe("1");
  await page.waitForTimeout(1600);
  const top = await page.locator("#load").evaluate((el) => el.getBoundingClientRect().top);
  const margin = await page.locator("#load").evaluate((el) => parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
  expect(Math.abs(top - margin)).toBeLessThanOrEqual(2);
});
