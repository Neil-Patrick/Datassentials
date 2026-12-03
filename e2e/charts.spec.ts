import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./test";
import { expectLoaded, pick } from "./helpers";

const CHURN = path.join(__dirname, "..", "public", "samples", "customer_churn.csv");

const fileInput = (page: Page) => page.locator('input[type="file"]');
const section = (page: Page) => page.getByRole("region", { name: "Visualize" });
const suggested = (page: Page) => page.getByRole("region", { name: "Suggested charts" });
const yours = (page: Page) => page.getByRole("region", { name: "Your charts" });
const builder = (page: Page) => page.getByRole("region", { name: "Make a chart" });
const figure = (page: Page, title: string) =>
  page.getByRole("figure").filter({ has: page.locator("figcaption", { hasText: new RegExp(`^${title}$`) }) });

/** Picks a chart type in the builder's custom dropdown. */
async function pickType(b: Locator, name: string) {
  await b.getByRole("combobox", { name: "Chart type" }).click();
  await b.getByRole("option", { name: new RegExp(`^${name}`) }).click();
  await expect(b.getByRole("combobox", { name: "Chart type" })).toHaveText(name);
}

async function loadChurn(page: Page) {
  await page.goto("/");
  await fileInput(page).setInputFiles(CHURN);
  await expectLoaded(page);
}

test("suggests a chart per suitable column, six at first, and Show more moves focus to the next", async ({ page }) => {
  await loadChurn(page);
  const s = suggested(page);
  await expect(s.getByRole("figure")).toHaveCount(6);
  await expect(figure(page, "Rows per month of signup_date")).toBeVisible();
  await expect(figure(page, "Share of rows by contract")).toBeVisible();
  await expect(figure(page, "Distribution of tenure_months")).toBeVisible();
  // customer_id is an ID: no histogram for it.
  await expect(s.getByText("customer_id")).toHaveCount(0);

  await s.getByRole("button", { name: "Show more charts (1 left)" }).click();
  await expect(s.getByRole("figure")).toHaveCount(7);
  await expect(figure(page, "Share of rows by churned")).toBeVisible();
  await expect(s.getByRole("button", { name: /Show more/ })).toHaveCount(0);
  await expect(s.locator(":scope > ul > li").nth(6)).toBeFocused();
});

test("the builder adds a chart with values to 2 decimals, and Remove takes it away", async ({ page }) => {
  await loadChurn(page);
  const b = builder(page);
  await pickType(b, "Bar chart");
  await pick(b, "Group by", "contract");
  await pick(b, "Show", "Average");
  await pick(b, "Of column", "monthly_charges");
  await b.getByRole("button", { name: "Add chart" }).click();

  const chart = yours(page).getByRole("figure");
  await expect(chart).toHaveCount(1);
  await expect(chart.locator("figcaption")).toHaveText("Average monthly_charges by contract");
  await expect(chart).toContainText("66.78");
  await expect(section(page).getByRole("status").first()).toHaveText(
    "Chart added: Average monthly_charges by contract.",
  );

  // The table keeps 4 decimals.
  await chart.getByRole("button", { name: "Show as table" }).click();
  await expect(chart.getByRole("table")).toContainText("66.7792");

  await chart.getByRole("button", { name: "Remove chart: Average monthly_charges by contract" }).click();
  await expect(yours(page)).toHaveCount(0);
  await expect(b.getByRole("button", { name: "Add chart" })).toBeFocused();
  await expect(section(page).getByRole("status").first()).toHaveText("Chart removed.");
});

test("each builder chart type draws, newest first", async ({ page }) => {
  await loadChurn(page);
  const b = builder(page);
  const add = b.getByRole("button", { name: "Add chart" });

  await pickType(b, "Pivot table");
  await pick(b, "Rows", "contract");
  await pick(b, "Columns", "churned");
  await add.click();
  await expect(figure(page, "Rows by contract and churned")).toBeVisible();

  await pickType(b, "Pie chart");
  await pick(b, "Column", "contract");
  await add.click();
  await expect(figure(page, "Share of rows by contract").last()).toBeVisible();

  await pickType(b, "Scatter plot");
  await pick(b, "Across (x)", "tenure_months");
  await pick(b, "Up (y)", "total_charges");
  await add.click();

  await pickType(b, "Line over time");
  await pick(b, "Per", "Year");
  await add.click();

  await expect(yours(page).locator("figcaption")).toHaveText([
    "Rows per year of signup_date",
    "total_charges against tenure_months",
    "Share of rows by contract",
    "Rows by contract and churned",
  ]);
});

test("the same column twice is refused with a message", async ({ page }) => {
  await loadChurn(page);
  const b = builder(page);
  await pickType(b, "Scatter plot");
  await pick(b, "Across (x)", "tenure_months");
  await pick(b, "Up (y)", "tenure_months");
  await b.getByRole("button", { name: "Add chart" }).click();
  await expect(b.getByText("Pick two different columns.")).toBeVisible();
  await expect(b.getByRole("combobox", { name: "Up (y)" })).toHaveAttribute("aria-invalid", "true");
  await expect(yours(page)).toHaveCount(0);
});

test("chart types no column fits are listed with the reason and can't be picked", async ({ page }) => {
  await page.goto("/");
  await fileInput(page).setInputFiles({
    name: "numbers.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("a,b\n1,2\n3,4\n5,7\n"),
  });
  await expectLoaded(page);
  const b = builder(page);
  const type = b.getByRole("combobox", { name: "Chart type" });
  await expect(type).toHaveText("Histogram");
  await type.click();
  const pie = b.getByRole("option", { name: /^Pie chart/ });
  await expect(pie).toHaveAttribute("aria-disabled", "true");
  await expect(pie).toContainText("needs a column with categories");
  await expect(b.getByRole("option", { name: /^Line over time/ })).toContainText("needs a date column");
  await expect(b.getByRole("option", { name: /^Scatter plot/ })).not.toHaveAttribute("aria-disabled");
  // Clicking a disabled type does nothing: the list stays open on Histogram.
  await pie.click({ force: true });
  await expect(type).toHaveAttribute("aria-expanded", "true");
  await expect(type).toHaveText("Histogram");
});

test("the chart type list works from the keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard test");
  await loadChurn(page);
  const type = builder(page).getByRole("combobox", { name: "Chart type" });
  await expect(type).toHaveText("Bar chart");
  await type.focus();
  await page.keyboard.press("ArrowDown");
  await expect(type).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(type).toHaveText("Pivot table");
  await expect(type).toHaveAttribute("aria-expanded", "false");
  await expect(type).toBeFocused();

  // Typing a letter opens the list on the next match; Escape closes without picking.
  await page.keyboard.press("s");
  await expect(type).toHaveAttribute("aria-expanded", "true");
  await expect(type).toHaveAttribute("aria-activedescendant", /option-5$/);
  await page.keyboard.press("Escape");
  await expect(type).toHaveAttribute("aria-expanded", "false");
  await expect(type).toHaveText("Pivot table");

  await page.keyboard.press("Enter");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press(" ");
  await expect(type).toHaveText("Part-to-whole bar");
  await expect(builder(page).getByRole("combobox", { name: "Column", exact: true })).toBeVisible();
});

test("the chart type list closes on an outside click", async ({ page }) => {
  await loadChurn(page);
  const b = builder(page);
  const type = b.getByRole("combobox", { name: "Chart type" });
  await type.click();
  await expect(b.getByRole("listbox")).toBeVisible();
  // A spot the list never covers (on phones it may open upwards over the heading).
  await page.mouse.click(2, 2);
  await expect(b.getByRole("listbox")).toBeHidden();
  await expect(type).toHaveText("Bar chart");
});

test("charts stay on the device, and Clear removes them", async ({ page, baseURL }) => {
  const foreign: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(baseURL!) && !url.startsWith("blob:") && !url.startsWith("data:")) foreign.push(url);
  });
  await loadChurn(page);
  await expect(suggested(page).getByRole("figure")).toHaveCount(6);
  const b = builder(page);
  await pickType(b, "Histogram");
  await b.getByRole("button", { name: "Add chart" }).click();
  await expect(yours(page).getByRole("figure")).toHaveCount(1);

  expect(foreign).toEqual([]);
  // The only allowed key is the tests' own loading-screen skip mark (e2e/test.ts); the site writes nothing.
  const stored = await page.evaluate(() => ({
    local: localStorage.length,
    session: Object.keys(sessionStorage).filter((key) => key !== "intro-seen").length,
    cookie: document.cookie,
  }));
  expect(stored).toEqual({ local: 0, session: 0, cookie: "" });

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(section(page)).toHaveCount(0);
  await expect(page.getByRole("figure")).toHaveCount(0);
});

test("the section never scrolls the page sideways", async ({ page }) => {
  await loadChurn(page);
  await expect(suggested(page).getByRole("figure")).toHaveCount(6);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});
