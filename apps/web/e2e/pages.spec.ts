/** Every kind of page opens, in both themes, without errors or accessibility problems. */

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  "/",
  "/explore",
  "/explore?q=psychology",
  "/explore/course/psy1101",
  "/explore/discipline/psy",
  "/explore/compare/courses?ids=psy1101,psy1102",
  "/degree",
  "/trends",
  "/important-dates-and-deadlines",
  "/features",
  "/changelog",
  "/donate",
  "/privacy",
  "/terms",
  "/no-such-page",
  "/carleton",
  "/carleton/explore",
  "/carleton/explore/course/comp1405",
  "/carleton/degree",
];

for (const address of PAGES) {
  test(address, async ({ page }, { project }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // Half of the pages in each theme keeps this quick.
    const dark = PAGES.indexOf(address) % 2 === (project.name === "phone" ? 0 : 1);
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");

    const wider = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(wider, "scrolls sideways").toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
}
