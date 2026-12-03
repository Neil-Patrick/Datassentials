// The loading screen. Uses Playwright's own `test`, not ./test, so the intro plays.
import { expect, test, type Page } from "@playwright/test";

const overlay = (page: Page) => page.locator("[data-intro-overlay]");

type Record = { parsed?: string | null; done?: number; overflowAtDone?: string };

/** Records the state once the HTML is parsed, and when (and how) the intro ends. */
async function record(page: Page) {
  await page.addInitScript(() => {
    const log: Record = {};
    (window as unknown as { __intro: Record }).__intro = log;
    document.addEventListener("DOMContentLoaded", () => {
      log.parsed = document.documentElement.getAttribute("data-intro");
    });
    window.addEventListener("intro:done", () => {
      log.done = performance.now();
      log.overflowAtDone = document.documentElement.style.overflow;
    });
  });
}
const recorded = (page: Page) => page.evaluate(() => (window as unknown as { __intro: Record }).__intro);

test("plays on load, then clears on its own by the 2.6s safety net", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await record(page);
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("data-intro", "done", { timeout: 3000 });
  await expect(overlay(page)).toBeHidden();
  const log = await recorded(page);
  expect(log.parsed).toBe("play");
  // About 1.85s once the styles apply; IntroController's safety net (2.6s from navigation) caps it on a busy machine.
  expect(log.done).toBeLessThan(2700);
  // Scrolling is restored once it ends.
  expect(log.overflowAtDone).toBe("");
  expect(errors).toEqual([]);
});

test("scrolling is locked while it plays", async ({ page }) => {
  await page.goto("/");
  // Read the state, the lock and the overlay in one go, so the intro can't end between the checks.
  const snapshot = () =>
    page.evaluate(() => {
      const root = document.documentElement;
      const shown = getComputedStyle(document.querySelector("[data-intro-overlay]")!).visibility === "visible";
      return [root.dataset.intro, root.style.overflow, shown].join();
    });
  // The controller locks scrolling as soon as it hydrates; the CSS keeps the overlay up for about 1.85s.
  await expect.poll(snapshot).toMatch(/^(play,hidden,true|done,,false)$/);
  test.skip((await snapshot()).startsWith("done"), "The page loaded too slowly to see the intro playing.");
});

test("a click skips it", async ({ page }) => {
  await page.goto("/");
  const state = await page.evaluate(() => document.documentElement.dataset.intro);
  test.skip(state !== "play", "The page loaded too slowly to see the intro playing.");
  await page.mouse.click(10, 10);
  await expect(page.locator("html")).toHaveAttribute("data-intro", "done", { timeout: 1000 });
  await expect(overlay(page)).toBeHidden();
});

test("a key skips it", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "Keyboard test");
  await page.goto("/");
  const state = await page.evaluate(() => document.documentElement.dataset.intro);
  test.skip(state !== "play", "The page loaded too slowly to see the intro playing.");
  // A lone modifier and a held-down key (a refresh shortcut's auto-repeat) don't skip it.
  await page.keyboard.press("Control");
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "F5", repeat: true })));
  expect(await page.evaluate(() => document.documentElement.dataset.intro)).toBe("play");
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveAttribute("data-intro", "done", { timeout: 1000 });
});

test("it never plays with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await record(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(overlay(page)).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.hasAttribute("data-intro"))).toBe(false);
  expect((await recorded(page)).parsed).toBeNull();
});

test("it is decorative: hidden from assistive technology", async ({ page }) => {
  await page.goto("/");
  await expect(overlay(page)).toHaveAttribute("aria-hidden", "true");
});
