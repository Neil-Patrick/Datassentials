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

test("the header holds only the wordmark; the privacy facts sit under the hero buttons", async ({ page }) => {
  await expect(page.locator("header")).toHaveText("Datassentials");
  const badge = page.getByRole("list").filter({ hasText: "In your browser" });
  await expect(badge.getByRole("listitem")).toHaveText(["In your browser", "No uploads", "Nothing saved"]);
  const [badgeTop, buttonBottom] = await Promise.all([
    badge.evaluate((el) => el.getBoundingClientRect().top),
    page.getByRole("button", { name: "Load a dataset" }).evaluate((el) => el.getBoundingClientRect().bottom),
  ]);
  expect(badgeTop).toBeGreaterThan(buttonBottom);
  // The example card is gone: the hero is text and buttons only.
  await expect(page.locator("figure")).toHaveCount(0);
});

test("the page is light only, even when the system prefers dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(250, 250, 250)");
});

test("how it works: the steps stack vertically and rise in on scroll only when motion is allowed", async ({ page }) => {
  const steps = page.getByRole("region", { name: "How it works" }).getByRole("listitem");
  await expect(steps).toHaveCount(3);
  const boxes = await steps.evaluateAll((els) => els.map((el) => el.getBoundingClientRect()));
  for (let i = 1; i < boxes.length; i++) {
    expect(boxes[i].top).toBeGreaterThanOrEqual(boxes[i - 1].bottom - 1);
    expect(Math.abs(boxes[i].left - boxes[0].left)).toBeLessThan(1);
  }

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const moving = await steps.first().evaluate((el) => {
    const s = getComputedStyle(el);
    return { name: s.animationName, timeline: s.getPropertyValue("animation-timeline") };
  });
  expect(moving).toEqual({ name: "rise", timeline: "view()" });

  // Reduced motion: no animation at all, so the steps sit in their resting place.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(steps.first()).toHaveCSS("animation-name", "none");
  await expect(steps.first()).toHaveCSS("opacity", "1");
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
  await expect(page.getByRole("button", { name: "Set requirements" })).toBeVisible();
  await page.getByRole("button", { name: "Try a sample", exact: true }).click();
  const first = page.getByRole("button", { name: "Customer churn (CSV)" });
  await expect(first).toBeFocused();
  await expect(first).toBeInViewport();
});
