import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Opens the requirements popup if it is not already open. The button reads
 * "Set requirements" before a report and "Edit requirements" after one.
 */
export async function openRequirements(page: Page) {
  const checkFit = page.getByRole("button", { name: "Check fit" });
  if (await checkFit.isVisible()) return;
  await page.getByRole("button", { name: /^(Set|Edit) requirements$/ }).click();
  await expect(checkFit).toBeVisible();
}

/** Waits until a loaded file has been analyzed and the popup can be opened. */
export async function expectLoaded(page: Page) {
  // Generous: the loading bar adds up to about a second, and parallel runs slow analysis down.
  await expect(page.getByRole("button", { name: /^(Set|Edit) requirements$/ })).toBeVisible({ timeout: 10_000 });
}

/** The samples start folded; open them with the toggle under the drop zone. */
export async function openSamples(page: Page) {
  await page.locator("summary", { hasText: "No file handy? Try a sample" }).click();
}

/** Pick an option in one of the site's dropdowns (ListSelect, an ARIA combobox). */
export async function pick(scope: Page | Locator, label: string, option: string) {
  const combo = scope.getByRole("combobox", { name: label, exact: true });
  await combo.click();
  await scope.getByRole("option", { name: option, exact: true }).click();
  await expect(combo).toHaveText(option);
}
