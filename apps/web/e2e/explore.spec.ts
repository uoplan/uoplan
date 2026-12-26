import { expect, test } from "@playwright/test";

test("every filter of the search gives courses", async ({ page }) => {
  await page.goto("/schedule");
  await page.getByRole("combobox", { name: /course/i }).fill("PSY 1101");
  await page.getByRole("option", { name: /^PSY 1101/ }).click();
  await expect(page.getByRole("button", { name: "PSY 1101, sections and options" })).toBeVisible();
  await page.goto("/explore");
  for (const name of ["Fits my timetable", "Lots of A grades"]) {
    const button = page.getByRole("button", { name });
    await button.click();
    await expect(page.getByRole("status").filter({ hasText: /\d+\+? courses/ })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await button.click();
    await expect(page.getByRole("heading", { name: "Browse by faculty" })).toBeVisible();
  }
});

test("trends show another subject, and one of its levels", async ({ page }) => {
  await page.goto("/trends");
  const choose = async (field: string, option: RegExp) => {
    await page.getByRole("combobox", { name: field }).click();
    await page.getByRole("listbox", { name: field }).getByRole("option", { name: option }).click();
  };
  await choose("Subject", /^PSY/);
  await expect(
    page
      .getByRole("main")
      .getByRole("link", { name: /^PSY \d/ })
      .first(),
  ).toBeVisible();
  await choose("Level", /^2000/);
  await expect(
    page
      .getByRole("main")
      .getByRole("link", { name: /^PSY 2/ })
      .first(),
  ).toBeVisible();
  await choose("Subject", /^All/);
  await expect(page.getByRole("main").getByRole("link", { name: /^PSY \d/ })).toHaveCount(0);
});

test("a course that is added goes to the timetable beside the list", async ({ page }) => {
  await page.goto("/explore");
  const add = page.getByRole("button", { name: /^Add .* to your timetable$/ });
  for (const n of [1, 2]) {
    const label = await add.first().getAttribute("aria-label");
    const code = /^Add (.*) to your/.exec(label ?? "")![1];
    await add.first().click();
    await expect(page.locator("#chosen [data-code]")).toHaveCount(n);
    await expect(page.locator(`#chosen [data-code="${code}"]`)).toBeVisible();
    await expect(page.getByRole("button", { name: label!, exact: true })).toHaveCount(0);
  }
  // Another takes its place, and nothing is left of the pictures that moved.
  await expect(add).toHaveCount(6);
  await expect(page.locator("body > [inert]")).toHaveCount(0);
});

test("the first course brings the timetable to the side of the explore pages", async ({ page }) => {
  await page.goto("/explore/course/iti1120");
  await expect(page.getByRole("button", { name: "Add to timetable" })).toBeVisible();
  await expect(page.locator("#chosen")).toHaveCount(0);
  await page.getByRole("button", { name: "Add to timetable" }).click();
  await expect(page.locator('#chosen [data-code="ITI 1120"]')).toBeVisible();

  await page.goto("/explore/faculty/engineering");
  const row = page.locator('#chosen [data-code="ITI 1120"]');
  await expect(row).toBeVisible();
  // Without its last course it goes again.
  await row.getByRole("button").last().click();
  await expect(page.locator("#chosen")).toHaveCount(0);
});
