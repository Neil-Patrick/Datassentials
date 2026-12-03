import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the FAQ lists seven questions, closed until opened, and opens from the keyboard", async ({ page }) => {
  const faq = page.getByRole("region", { name: "Frequently asked questions" });
  const questions = faq.locator("summary");
  await expect(questions).toHaveCount(7);
  const answer = faq.getByText(/^No\. Your browser reads and analyzes the file/);
  await expect(answer).toBeHidden();

  await questions.first().focus();
  await page.keyboard.press("Enter");
  await expect(answer).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(answer).toBeHidden();
});

test("FAQ answers quote the engine's real limits", async ({ page }) => {
  const faq = page.getByRole("region", { name: "Frequently asked questions" });
  for (const summary of await faq.locator("summary").all()) await summary.click();
  await expect(faq).toContainText("up to 50 MB");
  await expect(faq).toContainText("exactly one of: NA, na, N/A, n/a, null, NULL, Null, NaN, nan.");
  await expect(faq).toContainText("at least 95% of its non-missing values");
  await expect(faq).toContainText("at most 50 distinct values");
});

test("the FAQ sits under the tool, and the footer closes the page", async ({ page }) => {
  const faq = await page.getByRole("region", { name: "Frequently asked questions" }).boundingBox();
  const load = await page.locator("#load").boundingBox();
  expect(faq!.y).toBeGreaterThanOrEqual(load!.y + load!.height);

  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText("Datassentials");
  await expect(footer).toContainText("Your file stays on this device. Nothing is uploaded or saved.");
  await expect(footer.getByRole("link", { name: "Source on GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/Neil-Patrick/Datassentials",
  );
});
