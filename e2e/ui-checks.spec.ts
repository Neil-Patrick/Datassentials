import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";
import { openRequirements } from "./helpers";

/**
 * Layout and accessibility checks from the verify-ui skill, run on the full
 * tool (dataset loaded, fit report shown, profile visible). Widths are set
 * explicitly, so these run once, in the desktop project.
 */

const SMALL_CSV = path.join(__dirname, "fixtures", "small.csv");
const WIDTHS = [320, 375, 768, 1024, 1440];
const MIN_TARGET = 44;

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, "widths are set explicitly; run once in the desktop project");
});

/** Load the fixture and produce a report with pass, warn and fail entries. */
async function showEverything(page: Page) {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await openRequirements(page);
  await page.getByLabel("Minimum number of rows").fill("10");
  await page.getByLabel("Required columns").fill("City");
  await page.getByLabel("Maximum missing across all cells (%)").fill("20");
  await page.getByLabel("Not allowed").check();
  await page.getByRole("button", { name: "Check fit" }).click();
  await expect(page.getByRole("region", { name: "Fit report" })).toContainText("Does not fit");
  // Charts: the suggestions drawn, plus one built chart with its Remove button.
  const suggested = page.getByRole("region", { name: "Suggested charts" });
  await expect(suggested.getByRole("figure")).toHaveCount(3);
  await page.getByRole("region", { name: "Make a chart" }).getByRole("button", { name: "Add chart" }).click();
  await expect(page.getByRole("region", { name: "Your charts" }).getByRole("figure")).toHaveCount(1);
}

function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  return errors;
}

test("layout holds at every width: no sideways scroll, 44px targets, no overlap", async ({ page }) => {
  const errors = collectConsoleErrors(page);
  // Measure the resting layout: with motion, a section waiting to rise in sits 24px low.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await showEverything(page);

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });

    const result = await page.evaluate((min) => {
      // checkVisibility also excludes content inside a closed <details>.
      const visible = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && el.checkVisibility({ visibilityProperty: true });
      };
      const name = (el: Element) =>
        (el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.id || el.tagName).trim().slice(0, 40);

      // 1. The page itself never scrolls sideways.
      const hscroll = document.documentElement.scrollWidth - window.innerWidth;

      // 2. Touch targets: the control itself, or the label wrapping it, is at least 44 x 44.
      const small: string[] = [];
      let measured = 0;
      for (const el of document.querySelectorAll("button, a[href], input, select, textarea, summary, [role=button]")) {
        if (!visible(el)) continue;
        measured++;
        const box = (el.closest("label") ?? el).getBoundingClientRect();
        if (box.height < min - 0.5 || box.width < min - 0.5) small.push(`${name(el)} (${Math.round(box.width)}x${Math.round(box.height)})`);
      }

      // 3. Top-level sections never overlap each other.
      const sections = [...document.querySelectorAll("main section")].filter(
        (s) => visible(s) && s.parentElement?.closest("section") === null,
      );
      const overlaps: string[] = [];
      for (let i = 0; i < sections.length; i++) {
        for (let j = i + 1; j < sections.length; j++) {
          const a = sections[i].getBoundingClientRect();
          const b = sections[j].getBoundingClientRect();
          const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (x > 1 && y > 1) overlaps.push(`${name(sections[i].querySelector("h2")!)} / ${name(sections[j].querySelector("h2")!)}`);
        }
      }
      return { hscroll, small, overlaps, sections: sections.length, measured };
    }, MIN_TARGET);

    expect.soft(result.hscroll, `page scrolls sideways at ${width}px`).toBeLessThanOrEqual(0);
    expect.soft(result.small, `targets under ${MIN_TARGET}px at ${width}px`).toEqual([]);
    expect.soft(result.overlaps, `overlapping sections at ${width}px`).toEqual([]);
    expect(result.sections, "expected how it works, load, report, export and profile sections").toBeGreaterThanOrEqual(5);
    // The requirements fields live in the closed popup; the popup test below measures them.
    expect(result.measured, "the target check must actually measure the controls").toBeGreaterThanOrEqual(8);
  }

  expect(errors).toEqual([]);
});

test("keyboard: every control is reached in page order, with a visible focus ring", async ({ page }) => {
  const errors = collectConsoleErrors(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await showEverything(page);

  // Every control a keyboard user should reach, in DOM order. A radio group
  // is one tab stop (its checked radio), as browsers do.
  const expected = await page.evaluate(() => {
    const all = [
      ...document.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea, summary, [tabindex]"),
    ].filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || !el.checkVisibility({ visibilityProperty: true })) return false;
      if (el.tabIndex < 0 || (el as HTMLButtonElement).disabled) return false;
      if (el instanceof HTMLInputElement && el.type === "radio") return el.checked;
      return true;
    });
    all.forEach((el, i) => el.setAttribute("data-tab-order", String(i)));
    return all.length;
  });
  expect(expected).toBeGreaterThan(6);

  // Start tabbing from the top: clicking the header moves the browser's
  // sequential focus starting point there (body.focus() does not).
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator("header p").first().click();
  const reached: number[] = [];
  const unringed: string[] = [];
  for (let step = 0; step < expected + 5; step++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const ring = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2;
      return { order: Number(el.getAttribute("data-tab-order") ?? -1), ring, label: el.getAttribute("aria-label") || el.innerText || el.id };
    });
    if (info === null) break; // focus left the page: the end of the tab order
    if (info.order < 0) continue; // e.g. browser-internal focus targets
    if (reached.includes(info.order)) break;
    reached.push(info.order);
    if (!info.ring) unringed.push(String(info.label).slice(0, 40));
  }

  expect(unringed, "controls without a visible focus ring").toEqual([]);
  expect(reached, "every control reached once, in page order").toEqual([...Array(expected).keys()]);
  expect(errors).toEqual([]);
});

test("the requirements popup fits every width, with 44px targets, and keeps focus inside", async ({ page }) => {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(SMALL_CSV);
  await openRequirements(page);
  await page.getByRole("button", { name: "Add expected type" }).click();
  const dialog = page.getByRole("dialog");

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    const result = await dialog.evaluate((root, min) => {
      const box = root.getBoundingClientRect();
      const small: string[] = [];
      let measured = 0;
      for (const el of root.querySelectorAll("button, input, select, textarea")) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        measured++;
        const target = (el.closest("label") ?? el).getBoundingClientRect();
        if (target.height < min - 0.5 || target.width < min - 0.5) small.push(`${el.id || el.textContent} (${Math.round(target.width)}x${Math.round(target.height)})`);
      }
      return {
        inside: box.left >= 0 && box.right <= innerWidth + 0.5 && box.top >= 0 && box.bottom <= innerHeight + 0.5,
        // The fields scroll inside the popup, never the popup sideways.
        hscroll: root.scrollWidth - root.clientWidth + Math.max(...[...root.querySelectorAll("div")].map((d) => d.scrollWidth - d.clientWidth)),
        small,
        measured,
      };
    }, MIN_TARGET);
    expect.soft(result.inside, `popup inside the viewport at ${width}px`).toBe(true);
    expect.soft(result.hscroll, `popup scrolls sideways at ${width}px`).toBeLessThanOrEqual(0);
    expect.soft(result.small, `popup targets under ${MIN_TARGET}px at ${width}px`).toEqual([]);
    expect(result.measured).toBeGreaterThanOrEqual(10);
  }

  // Modal: tabbing past the last control wraps within the popup, never to the page behind.
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    const inside = await page.evaluate(() => !!document.activeElement?.closest("dialog") || document.activeElement === document.body);
    expect(inside).toBe(true);
  }
});

test("reduced motion: no element animates or transitions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await showEverything(page);
  // Guard: an element that would move, to prove the global reduced-motion rule cancels it.
  await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.id = "motion-probe";
    probe.style.transition = "opacity 300ms ease-out";
    probe.style.animation = "probe-spin 300ms infinite";
    document.body.append(probe);
  });
  const moving = await page.evaluate(() => {
    const seconds = (v: string) =>
      Math.max(...v.split(",").map((part) => (part.trim().endsWith("ms") ? parseFloat(part) / 1000 : parseFloat(part))));
    const found: string[] = [];
    for (const el of document.querySelectorAll("*")) {
      for (const pseudo of [null, "::before", "::after"]) {
        const s = getComputedStyle(el, pseudo);
        // A delay would hold an element at its "from" state (e.g. an empty meter).
        if (
          seconds(s.animationDuration) > 0.001 ||
          seconds(s.transitionDuration) > 0.001 ||
          seconds(s.animationDelay) > 0.001
        ) {
          found.push(`${el.tagName.toLowerCase()}${pseudo ?? ""}`);
        }
      }
    }
    return found;
  });
  expect(moving).toEqual([]);
});

test("hover effects: decorative lift with motion, none with reduced motion", async ({ page, isMobile }) => {
  test.skip(isMobile, "hover needs a mouse");
  const lifted = async () => {
    // The step card: the heading sits in a text column beside the illustration.
    const step = page.getByRole("heading", { level: 3 }).first().locator("../..");
    await step.hover();
    const card = await step.evaluate((el) => getComputedStyle(el).translate);
    const chart = page.locator("figure").first();
    await chart.scrollIntoViewIfNeeded();
    await chart.hover();
    const figure = await chart.evaluate((el) => getComputedStyle(el).translate);
    return [card, figure];
  };
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await showEverything(page);
  // Mid-transition or settled, a hovered card has moved off its rest position.
  expect((await lifted()).every((t) => t !== "none")).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await lifted()).toEqual(["none", "none"]);
});

test("the footer underline grows on hover", async ({ page, isMobile }) => {
  test.skip(isMobile, "hover needs a mouse");
  await page.goto("/");
  const label = page.getByRole("contentinfo").getByRole("link", { name: "LinkedIn" }).locator(".grow-underline");
  const size = () => label.evaluate((el) => getComputedStyle(el).backgroundSize);
  expect(await size()).toMatch(/^0% 2px/);
  await label.hover();
  await expect.poll(size).toMatch(/^100% 2px/);
});

test("screenshots at every width", async ({ page }) => {
  // Reduced motion, so sections below the fold aren't waiting to rise in.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await showEverything(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join("test-results", "screenshots", `tool-${width}.png`), fullPage: true });
  }
});

test("motion: with motion allowed, the report rises in and its meter fills", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await showEverything(page);
  const report = page.getByRole("region", { name: "Fit report" });
  const names = await report.evaluate((el) => {
    const panel = el.parentElement!;
    const part = el.querySelector("[data-status]")!.parentElement!;
    return [getComputedStyle(panel).animationName, getComputedStyle(part).animationName];
  });
  expect(names).toEqual(["rise", "grow"]);
  // The breathing glow is decorative and never takes pointer events.
  const glow = page.locator(".hero-glow");
  await expect(glow).toHaveAttribute("aria-hidden", "true");
  expect(await glow.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
});
