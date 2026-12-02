import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

/** Fixes from the impeccable finish review, kept from regressing. */

const SMALL_CSV = path.join(__dirname, "fixtures", "small.csv");

async function load(page: Page) {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expect(page.getByRole("button", { name: "Check fit" })).toBeVisible();
}

test("samples fold away after a load, and still work from the toggle", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Customer churn (CSV)" })).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await expect(page.getByRole("button", { name: "Check fit" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Customer churn (CSV)" })).toBeHidden();

  await page.getByText("Try a sample instead").click();
  await page.getByRole("button", { name: "Customer churn (CSV)" }).click();
  await expect(page.getByRole("status").first()).toContainText("Analyzed customer_churn.csv");
});

test("on desktop the requirements start in the first viewport after a load", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop layout");
  await page.setViewportSize({ width: 1440, height: 900 });
  await load(page);
  // The hero sits above the tool; "Load a dataset" scrolls the tool to the top.
  await page.locator("#load").evaluate((el) => el.scrollIntoView({ block: "start" }));
  const heading = page.getByRole("heading", { name: "What do you need from this dataset?" });
  const box = await heading.boundingBox();
  expect(box!.y + box!.height).toBeLessThan(900);
});

test("the user's own column name in a check is written in the spec colour", async ({ page }) => {
  await load(page);
  await page.getByLabel("Required columns").fill("City");
  await page.getByRole("button", { name: "Check fit" }).click();
  const report = page.getByRole("region", { name: "Fit report" });
  // Screen readers still hear the whole label in one piece.
  await expect(report.getByText("Warn: Required column: City")).toBeVisible();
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
  const form = page.locator("form");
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

test("before a report, a placeholder says where it will appear", async ({ page, isMobile }) => {
  await page.goto("/");
  const placeholder = page.getByText("Load a dataset and say what you need. Your verdict and every check will appear here.");
  await expect(placeholder).toBeVisible();
  // Not a "Fit report" region until there is a real report.
  await expect(page.getByRole("region", { name: "Fit report" })).toHaveCount(0);
  if (!isMobile) {
    // Desktop: beside the load panel, not under it.
    await page.setViewportSize({ width: 1440, height: 900 });
    const load = await page.locator("#load").boundingBox();
    const box = await placeholder.boundingBox();
    expect(box!.x).toBeGreaterThan(load!.x + load!.width);
  }
  // Still there after a load, until Check fit; then the real report replaces it.
  await load(page);
  await expect(placeholder).toBeVisible();
  await page.getByLabel("Minimum number of rows").fill("1");
  await page.getByRole("button", { name: "Check fit" }).click();
  await expect(page.getByRole("region", { name: "Fit report" })).toBeVisible();
  await expect(placeholder).toHaveCount(0);
});

test("on desktop the verdict stays in view while scrolling the form", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop layout");
  await page.setViewportSize({ width: 1440, height: 900 });
  await load(page);
  await page.getByLabel("Minimum number of rows").fill("10");
  await page.getByRole("button", { name: "Check fit" }).click();
  const verdict = page.getByRole("region", { name: "Fit report" }).getByText("Does not fit", { exact: true });
  await expect(verdict).toBeVisible();
  // Scroll so the bottom of the form (Check fit) is at the bottom of the screen.
  await page.getByRole("button", { name: "Check fit" }).evaluate((el) => el.scrollIntoView({ block: "end" }));
  await expect(verdict).toBeInViewport();
});
