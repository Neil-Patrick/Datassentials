import { test as base } from "@playwright/test";

/**
 * Every spec uses this `test`: the page sets the loading screen's skip mark
 * (src/lib/intro.ts, INTRO_SEEN_KEY) before any page script runs, so the
 * intro never gets in the way. e2e/intro.spec.ts uses Playwright's own
 * `test` to see it play.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.addInitScript(() => sessionStorage.setItem("intro-seen", "1"));
    await provide(page);
  },
});

export { expect } from "@playwright/test";
