import { expect, test } from "@playwright/test";

// Fonts are self-hosted through next/font: loading the page must not contact
// any other origin (no Google Fonts, no CDN), and the three faces must load.
test("fonts are self-hosted and every request stays on this site", async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const foreign: string[] = [];
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (url.protocol.startsWith("http") && url.origin !== origin) foreign.push(req.url());
  });

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const families = await page.evaluate(async () => {
    await document.fonts.ready;
    // Make sure each face is actually requested, not just declared.
    const faces = ["600 1em var(--font-barlow-condensed)", "1em var(--font-manrope)", "1em var(--font-jetbrains-mono)"];
    const css = getComputedStyle(document.documentElement);
    for (const f of faces) {
      const family = css.getPropertyValue(f.match(/--[\w-]+/)![0]).split(",")[0].trim();
      await document.fonts.load(f.replace(/var\(--[\w-]+\)/, family));
    }
    return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/['"]/g, ""));
  });

  expect(foreign).toEqual([]);
  for (const name of ["Barlow Condensed", "Manrope", "JetBrains Mono"]) {
    expect(families.some((f) => f.includes(name))).toBe(true);
  }
});
