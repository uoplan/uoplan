/** The HTML itself, as search engines read it, has the title and text of the page. */

import { expect, test } from "@playwright/test";

const TITLES = {
  "/": /^uoPlan: uOttawa course planner$/,
  "/explore/course/CSI2110": /^CSI 2110 .+ \| uoPlan$/,
  "/carleton/explore/course/comp1405": /^COMP 1405 .+ \| uoPlan$/,
  "/explore/discipline/csi": /\(CSI\) courses at uOttawa/,
};

for (const [address, title] of Object.entries(TITLES)) {
  test(address, async ({ request }) => {
    const html = await (await request.get(address)).text();
    expect(/<title>(.*?)<\/title>/.exec(html)?.[1]).toMatch(title);
    expect(html).toContain(
      `<link rel="canonical" href="https://uoplan.party${address.toLowerCase()}"`,
    );
    expect(html).toContain('<main class="static"><h1>');
  });
}

test("going to another page inside the site only loads files", async ({ page }) => {
  await page.goto("/explore/discipline/csi");
  const asked: string[] = [];
  page.on("request", (request) => asked.push(new URL(request.url()).pathname));
  await page.locator('a[href="/explore/course/csi2110"]').first().click();
  await expect(page).toHaveURL(/csi2110/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("CSI 2110");
  await page.waitForLoadState("networkidle");
  expect(asked.filter((path) => !/^\/(assets\/|data\/|favicon\.svg$)/.test(path))).toEqual([]);
});
