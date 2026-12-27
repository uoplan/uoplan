import { expect, test } from "@playwright/test";

test("finding a course and adding it", async ({ page }) => {
  await page.goto("/explore");
  await page
    .getByRole("main")
    .getByPlaceholder(/Search by code/)
    .fill("intro to psychology");
  await page
    .getByRole("link", { name: /PSY 1101/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("PSY 1101");
  await page.getByRole("button", { name: "Add to timetable" }).click();
  const tabs = page.getByRole("navigation", { name: "Main" });
  await tabs.getByRole("link", { name: "Timetable", exact: true }).click();
  await expect(
    page
      .getByRole("main")
      .getByRole("button", { name: /^PSY 1101, .*\d:\d\d/ })
      .first(),
  ).toBeVisible();
});

test("a field never makes the page zoom in", async ({ page }) => {
  const small = () =>
    page.locator("input:visible, select:visible").evaluateAll((fields) =>
      fields
        // An iPhone zooms in on anything smaller.
        .filter((field) => parseFloat(getComputedStyle(field).fontSize) < 16)
        .map((field) => field.outerHTML),
    );
  for (const path of ["/", "/explore", "/trends", "/explore/course/csi2110", "/degree"]) {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible();
    expect(await small()).toEqual([]);
  }
});

test("the keyboard leaves a dialog in view and the page as it was", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Import it from/ }).click();
  const dialog = page.getByRole("dialog");
  const before = await page.locator("#root").boundingBox();
  // What a browser reports once the keyboard is open.
  const { width, height } = page.viewportSize()!;
  const visible = height - 330;
  await page.evaluate((visible) => {
    const view = window.visualViewport!;
    Object.defineProperty(view, "height", { value: visible });
    view.dispatchEvent(new Event("resize"));
  }, visible);
  await expect
    .poll(async () => {
      const box = await dialog.boundingBox();
      return box && box.y >= 0 && box.y + box.height <= visible + 1 && box.width === width;
    })
    .toBe(true);
  expect(await page.locator("#root").boundingBox()).toEqual(before);
});

test("a long list of matches does not go under the bar at the bottom", async ({ page }) => {
  await page.goto("/degree");
  await page.getByRole("combobox", { name: /Search programs/ }).tap();
  await page.getByRole("combobox", { name: /Search programs/ }).fill("computer");
  await expect(page.getByRole("option").first()).toBeVisible();
  await page.evaluate(() => scrollTo(0, 1e5));
  const bottoms = () =>
    page.evaluate(() => [
      document.querySelector("#tabs")!.getBoundingClientRect().bottom - innerHeight,
      document.querySelector("[role=listbox]")!.getBoundingClientRect().bottom <=
        document.querySelector("#tabs")!.getBoundingClientRect().top,
    ]);
  await expect.poll(bottoms).toEqual([0, true]);
});

test.describe("in Firefox on an iPhone", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/146.0 Mobile/15E148 Safari/605.1.15",
  });

  test("the tabs float above the edge of the screen", async ({ page }) => {
    await page.goto("/explore/course/psy1101");
    const box = (await page.locator("#tabs").boundingBox())!;
    const { width, height } = page.viewportSize()!;
    expect(box.x).toBeGreaterThan(0);
    expect(box.x + box.width).toBeLessThan(width);
    expect(box.y + box.height).toBeLessThan(height);
    const add = page.getByRole("button", { name: "Add to timetable" }).last();
    const above = (await add.boundingBox())!;
    expect(above.y + above.height).toBeLessThan(box.y);
  });
});

test("a course can be found from any page and removed again", async ({ page }) => {
  await page.goto("/degree");
  const tabs = page.getByRole("navigation", { name: "Main" });
  await tabs.getByRole("button", { name: "Search" }).tap();
  const sheet = page.getByRole("dialog", { name: "Find a course" });
  await expect(sheet.getByRole("searchbox")).toBeFocused();
  await sheet.getByRole("searchbox").fill("psy 1101");
  await sheet.getByRole("button", { name: "Add PSY 1101 to your timetable" }).tap();
  await sheet.getByRole("link", { name: /PSY 1101/ }).tap();
  await expect(page).toHaveURL(/\/explore\/course\/psy-?1101/);
  await expect(sheet).toBeHidden();
  await tabs.getByRole("link", { name: "Timetable", exact: true }).tap();
  await page.getByRole("button", { name: "PSY 1101", exact: true }).tap();
  await page.getByRole("button", { name: "Remove", exact: true }).tap();
  await expect(page.getByRole("button", { name: "PSY 1101", exact: true })).toBeHidden();
  await tabs.getByRole("button", { name: "Search" }).tap();
  await sheet.getByRole("searchbox").fill("mat 1341");
  await sheet.getByRole("button", { name: "Add MAT 1341 to your timetable" }).tap();
  await sheet.getByRole("button", { name: "Close" }).tap();
  await page.getByRole("button", { name: "Remove: MAT 1341" }).tap();
  await expect(page.getByRole("button", { name: "MAT 1341", exact: true })).toBeHidden();
});
