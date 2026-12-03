import { expect, test } from "@playwright/test";
import { openRequirements, openSamples } from "./helpers";
import { SAMPLES } from "../src/content/samples";

const status = (page: import("@playwright/test").Page) => page.getByRole("status").first();

for (const sample of SAMPLES) {
  test(`loads the ${sample.title} sample from this site`, async ({ page, baseURL }) => {
    const requests: string[] = [];
    page.on("request", (r) => requests.push(r.url()));
    await page.goto("/");
    await openSamples(page);
    await page.getByRole("button", { name: sample.title }).click();
    await expect(status(page)).toHaveText(
      `Analyzed ${sample.file}: ${sample.rows.toLocaleString("en-US")} rows, ${sample.columns} columns.`,
    );
    expect(requests).toContain(`${baseURL}/samples/${sample.file}`);
    expect(requests.filter((url) => !url.startsWith(baseURL!) && !url.startsWith("blob:"))).toEqual([]);
  });
}

test("explains when a sample can't be downloaded", async ({ page }) => {
  await page.route("**/samples/**", (route) => route.abort());
  await page.goto("/");
  await openSamples(page);
  await page.getByRole("button", { name: SAMPLES[0].title }).click();
  await expect(status(page)).toContainText("The sample couldn't be loaded.");
  // The buttons work again for a retry.
  await expect(page.getByRole("button", { name: SAMPLES[0].title })).toBeEnabled();
});

test("a sample can be checked like any file", async ({ page }) => {
  await page.goto("/");
  await openSamples(page);
  await page.getByRole("button", { name: "Customer churn (CSV)" }).click();
  await openRequirements(page);
  await page.getByLabel("Target column").fill("churned");
  await page.getByLabel("Maximum class imbalance ratio").fill("4");
  await page.getByLabel("Not allowed").check();
  await page.getByRole("button", { name: "Check fit" }).click();
  const report = page.getByRole("region", { name: "Fit report" });
  await expect(report).toContainText("Does not fit");
  await expect(report.getByText("Fail: Duplicate rows")).toBeVisible();
});
