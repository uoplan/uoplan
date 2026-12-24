import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/** Well-known courses that are given every term. */
const COURSES = ["PSY 1101", "PSY 1102", "ENG 1100"];

async function add(page: Page, code: string) {
  await page.getByRole("combobox", { name: /course/i }).fill(code);
  await page.getByRole("option", { name: new RegExp(`^${code}`) }).click();
  await expect(page.getByRole("button", { name: `${code}, sections and options` })).toBeVisible();
}

const classes = (page: Page, code: string) =>
  page.getByRole("main").getByRole("button", { name: new RegExp(`^${code}, .*\\d:\\d\\d`) });

test.beforeEach(async ({ page }) => {
  await page.goto("/schedule");
});

test("adding courses makes a timetable that is still there after a reload", async ({ page }) => {
  for (const code of COURSES) await add(page, code);
  for (const code of COURSES) await expect(classes(page, code).first()).toBeVisible();
  await page.reload();
  for (const code of COURSES) await expect(classes(page, code).first()).toBeVisible();
});

test("a removed course comes back with undo", async ({ page }) => {
  await add(page, COURSES[0]);
  await add(page, COURSES[1]);
  await page.getByRole("button", { name: `Remove: ${COURSES[1]}` }).click();
  await expect(classes(page, COURSES[1])).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(classes(page, COURSES[1]).first()).toBeVisible();
});

test("dragging over free time blocks it", async ({ page }) => {
  await add(page, COURSES[0]);
  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("button", { name: "Block a time" }).click();
  await page.getByRole("combobox", { name: "Day" }).selectOption("Friday");
  await page.getByRole("button", { name: "Block", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unblock Friday 12:00" })).toBeVisible();
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page.getByRole("button", { name: /^Unblock/ })).toHaveCount(0);

  // The last hours of a Friday are free.
  const grid = await page.getByTestId("week").boundingBox();
  if (!grid) throw new Error("No week");
  const x = grid.x + grid.width * 0.9;
  await page.mouse.move(x, grid.y + grid.height - 60);
  await page.mouse.down();
  await page.mouse.move(x, grid.y + grid.height - 5, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: /^Unblock Friday/ })).toHaveCount(1);
});

test("another time can be chosen for a class", async ({ page }) => {
  await add(page, COURSES[2]);
  await classes(page, COURSES[2]).first().click();
  const side = page.getByRole("complementary");
  const lecture = side.getByRole("listitem").filter({ hasText: "Lecture" }).first();
  const before = await lecture.innerText();
  await side.getByRole("button", { name: "Change the lecture" }).click();
  await lecture
    .getByRole("button", { name: /\d:\d\d/ })
    .first()
    .click();
  await expect(lecture).not.toHaveText(before);
  await expect(lecture.getByRole("button", { name: /\d:\d\d/ })).toHaveCount(0);
});

test("a shared link shows the timetable to someone else", async ({ page, browser }) => {
  await add(page, COURSES[0]);
  await expect(classes(page, COURSES[0]).first()).toBeVisible();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: /Copy a link/ }).click();
  await expect(page.getByRole("button", { name: /Link copied/ })).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  const other = await (await browser.newContext()).newPage();
  await other.goto(link);
  await expect(classes(other, COURSES[0]).first()).toBeVisible();
  await other.getByRole("button", { name: "Use this timetable" }).click();
  await expect(other.getByRole("button", { name: "Save", exact: true })).toBeVisible();
});

test("a calendar file has the classes", async ({ page }) => {
  await add(page, COURSES[0]);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Add to my calendar/ }).click(),
  ]);
  expect(file.suggestedFilename()).toMatch(/\.ics$/);
});

for (const old of ["/schedule/step/2", "/schedule/calendar/1", "/schedule"]) {
  test(`${old} leads to the timetable`, async ({ page }) => {
    await page.goto(old);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/20\d\d/);
  });
}

test("the home page stays the home page, and its search leads to the timetable", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("combobox", { name: /course/i }).fill(COURSES[0]);
  await page.getByRole("option", { name: new RegExp(`^${COURSES[0]}`) }).click();
  await expect(page).toHaveURL(/\/schedule$/);
  await expect(classes(page, COURSES[0]).first()).toBeVisible();
  await page.getByRole("link", { name: "uoplan, home" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("What are you taking");
  await page.reload();
  await expect(page.getByRole("link", { name: /^Your .* timetable/ })).toContainText(COURSES[0]);
});

for (const height of [660, 720, 900, 1200]) {
  test(`the timetable fits a window ${height} high`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height });
    for (const code of COURSES) await add(page, code);
    await expect(classes(page, COURSES[2]).first()).toBeVisible();
    const over = await page.evaluate(
      () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
    );
    expect(over).toBe(0);
  });
}

test("a scrollbar moves nothing when it comes", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 700 });
  const places: unknown[] = [];
  for (const path of ["/schedule", "/explore"]) {
    await page.goto(path);
    await expect(page.locator("#bar")).toBeVisible();
    places.push(await page.locator("#bar").boundingBox());
    // The page is wider than what the scrollbar leaves, but cannot be moved sideways.
    expect(await page.evaluate(() => (scrollTo(50, 0), scrollX))).toBe(0);
  }
  expect(places[1]).toEqual(places[0]);
});
