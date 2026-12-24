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
  await page.getByRole("link", { name: "Timetable", exact: true }).click();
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
  await page.getByRole("main").getByRole("button", { name: "Set your degree" }).click();
  await expect(page.getByRole("dialog").getByRole("searchbox")).toBeVisible();
  expect(await small()).toEqual([]);
});

test("the keyboard leaves a dialog in view and the page as it was", async ({ page }) => {
  await page.goto("/degree");
  await page.getByRole("main").getByRole("button", { name: "Set your degree" }).click();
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
