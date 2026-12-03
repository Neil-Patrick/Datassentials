import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const upButton = (page: Page) => page.getByRole("button", { name: "Back to top" });
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);
const toBottom = (page: Page) =>
  page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("Back to top appears only past halfway down the page", async ({ page }) => {
  await expect(upButton(page)).toBeHidden();
  await page.evaluate(() => window.scrollTo({ top: 200, behavior: "instant" }));
  await expect(upButton(page)).toBeHidden();
  await toBottom(page);
  await expect(upButton(page)).toBeVisible();
  const box = await upButton(page).boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
});

test("Back to top glides up, then moves focus to the headline", async ({ page }) => {
  await toBottom(page);
  const start = await scrollY(page);
  await upButton(page).click();
  // Part way through the eased jump: moving, not yet at the top.
  await page.waitForTimeout(200);
  const mid = await scrollY(page);
  expect(mid).toBeGreaterThan(0);
  expect(mid).toBeLessThan(start);
  await expect.poll(() => scrollY(page)).toBe(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(upButton(page)).toBeHidden();
});

test("with reduced motion, Back to top jumps at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await toBottom(page);
  await expect(upButton(page)).toBeVisible();
  await upButton(page).click();
  expect(await scrollY(page)).toBe(0);
});

test("Back to top works from the keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard test");
  await toBottom(page);
  await upButton(page).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => scrollY(page)).toBe(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

test("wheel scrolling cancels a jump in progress", async ({ page, isMobile }) => {
  test.skip(isMobile, "mouse wheel");
  await toBottom(page);
  await upButton(page).click();
  await page.waitForTimeout(150);
  await page.mouse.wheel(0, 200);
  const after = await scrollY(page);
  await page.waitForTimeout(400);
  // The jump stopped: the page did not keep gliding to the top.
  expect(await scrollY(page)).toBeGreaterThanOrEqual(after - 5);
  expect(await scrollY(page)).toBeGreaterThan(0);
});

test("the hero's Try a sample glides to the samples", async ({ page }) => {
  await page.getByRole("button", { name: "Try a sample" }).click();
  await page.waitForTimeout(150);
  const mid = await scrollY(page);
  await expect.poll(() => scrollY(page)).toBeGreaterThan(mid);
  await expect(page.getByRole("button", { name: /Customer churn/ })).toBeFocused();
});

test("at the very bottom, Back to top never covers a footer link", async ({ page, isMobile }) => {
  test.skip(isMobile, "widths are set explicitly");
  for (const width of [320, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await toBottom(page);
    await expect(upButton(page)).toBeVisible();
    const up = (await upButton(page).boundingBox())!;
    for (const link of await page.getByRole("contentinfo").getByRole("link").all()) {
      const b = (await link.boundingBox())!;
      const overlap = Math.min(up.x + up.width, b.x + b.width) > Math.max(up.x, b.x) && Math.min(up.y + up.height, b.y + b.height) > Math.max(up.y, b.y);
      expect(overlap, `Back to top covers ${await link.textContent()} at ${width}px`).toBe(false);
    }
  }
});

const indicatorThumb = (page: Page) => page.locator("[data-scroll-indicator] > div");
const thumbOpacity = (page: Page) => indicatorThumb(page).evaluate((el) => getComputedStyle(el).opacity);

test("the page has no scrollbar of its own", async ({ page }) => {
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth)).toBe("none");
});

test("the scroll indicator shows while scrolling, then fades", async ({ page }) => {
  await expect.poll(() => thumbOpacity(page)).toBe("0");
  await page.evaluate(() => window.scrollTo({ top: 600, behavior: "instant" }));
  await expect.poll(() => thumbOpacity(page)).toBe("1");
  const box = (await indicatorThumb(page).boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(32);
  // It sits in the page's right edge and follows the scroll.
  const width = page.viewportSize()!.width;
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  expect(box.x).toBeGreaterThan(width - 16);
  await toBottom(page);
  await expect
    .poll(async () => {
      const b = (await indicatorThumb(page).boundingBox())!;
      return Math.round(b.y + b.height);
    })
    .toBeGreaterThanOrEqual(page.viewportSize()!.height - 4);
  // A second after scrolling stops, it fades out.
  await expect.poll(() => thumbOpacity(page), { timeout: 3000 }).toBe("0");
});

test("the scroll indicator never takes clicks and is hidden from assistive tech", async ({ page }) => {
  const track = page.locator("[data-scroll-indicator]");
  await expect(track).toHaveAttribute("aria-hidden", "true");
  expect(await track.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
});

test("with nothing to scroll there is no thumb", async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector("main")!.style.display = "none";
    document.querySelector("footer")!.style.display = "none";
  });
  await page.setViewportSize({ width: 800, height: 2000 });
  await expect.poll(async () => (await indicatorThumb(page).boundingBox())?.height ?? 0).toBe(0);
});
