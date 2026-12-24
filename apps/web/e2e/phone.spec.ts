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
