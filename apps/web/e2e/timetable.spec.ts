import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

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
  await page.getByRole("main").getByRole("button", { name: "Undo" }).click();
  await expect(classes(page, COURSES[1]).first()).toBeVisible();
  await page.getByRole("main").getByRole("button", { name: "Redo" }).click();
  await expect(classes(page, COURSES[1])).toHaveCount(0);
});

test("a blocked time can be moved, and made longer from both ends", async ({ page }) => {
  await add(page, COURSES[0]);
  const drag = async (from: [number, number], to: [number, number]) => {
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 6 });
    await page.mouse.up();
  };
  const grid = await page.getByTestId("week").boundingBox();
  if (!grid) throw new Error("No week");
  // The last hours of a Friday are free, and so is much of the day after a move.
  const [x, end] = [grid.x + grid.width * 0.9, grid.y + grid.height];
  await drag([x, end - 100], [x, end - 40]);
  const close = page.getByRole("button", { name: /^Unblock/ });
  const block = page.locator("[data-movable]");
  await expect(close).toHaveCount(1);
  const boxNow = async () => {
    await page.waitForFunction(() =>
      document.getAnimations().every((a) => a.playState !== "running"),
    );
    const box = await block.boundingBox();
    if (!box) throw new Error("No block");
    return { ...box, middle: box.x + box.width / 2, bottom: box.y + box.height };
  };

  const first = await boxNow();
  await drag([first.x + 15, first.y + 20], [first.x + 15, first.y - 60]);
  await expect.poll(async () => (await boxNow()).y).toBeLessThan(first.y - 40);
  const moved = await boxNow();
  expect(moved.height).toBeCloseTo(first.height, 0);

  await drag([moved.middle, moved.y + 3], [moved.middle, moved.y - 40]);
  await expect.poll(async () => (await boxNow()).y).toBeLessThan(moved.y - 20);
  const higher = await boxNow();
  expect(higher.bottom).toBeCloseTo(moved.bottom, 0);

  await drag([higher.middle, higher.bottom - 3], [higher.middle, higher.bottom + 40]);
  await expect.poll(async () => (await boxNow()).bottom).toBeGreaterThan(higher.bottom + 20);
  await expect(close).toHaveCount(1);

  for (const { y, bottom } of [higher, moved, first]) {
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(async () => (await boxNow()).y).toBeCloseTo(y, 0);
    expect((await boxNow()).bottom).toBeCloseTo(bottom, 0);
  }
  await page.keyboard.press("ControlOrMeta+z");
  await expect(close).toHaveCount(0);
});

test("dragging over free time blocks it", async ({ page }) => {
  await add(page, COURSES[0]);
  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("button", { name: "Block a time" }).click();
  await page.getByRole("combobox", { name: "Day" }).click();
  await page.getByRole("option", { name: "Friday" }).click();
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

test("the home page says what it is, and adds a course it suggests", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("uoPlan: uOttawa course planner");
  const course = page.getByRole("main").getByRole("listitem").getByRole("button").first();
  await expect(course).toContainText(/average.*rated/);
  const code = (await course.locator("b").first().textContent())!;
  await course.click();
  await expect(page).toHaveURL(/\/schedule$/);
  await expect(page.getByRole("button", { name: `${code}, sections and options` })).toBeVisible();
});

test("the home page stays the home page, and its search leads to the timetable", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("combobox", { name: /course/i }).fill(COURSES[0]);
  // It searches at first; the pill keeps what is typed.
  await page.getByRole("button", { name: /Change to adding/ }).click();
  await page.getByRole("option", { name: new RegExp(`^${COURSES[0]}`) }).click();
  await expect(page).toHaveURL(/\/schedule$/);
  await expect(classes(page, COURSES[0]).first()).toBeVisible();
  await page.getByRole("link", { name: "uoPlan, home" }).click();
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

const middle = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not on the page");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, height: box.height };
};

test("a class can be dragged to another section and back", async ({ page }) => {
  const code = COURSES[2];
  await add(page, code);
  const names = () =>
    classes(page, code).evaluateAll((all) => all.map((c) => c.getAttribute("aria-label")));
  await expect(classes(page, code).first()).toBeVisible();
  const before = await names();
  const week = await middle(page.getByTestId("week"));

  await classes(page, code).first().hover();
  const from = await middle(classes(page, code).first());
  await page.mouse.down();
  await page.mouse.move(from.x + 20, from.y, { steps: 3 });
  const spot = page.locator("[data-spot]").last();
  await expect(spot).toBeVisible();
  // The week stays as it is while something moves over it.
  expect((await middle(page.getByTestId("week"))).height).toBeCloseTo(week.height, 0);
  const to = await middle(spot);
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(names).not.toEqual(before);

  // Waits until it has arrived.
  await classes(page, code).first().hover();
  const there = await middle(classes(page, code).first());
  await page.mouse.down();
  await page.mouse.move(there.x + 20, there.y, { steps: 3 });
  await expect(page.locator("[data-spot]").first()).toBeVisible();
  await page.mouse.move(from.x, from.y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(names).toEqual(before);
});

test("an open course stays among the others until something else is clicked", async ({ page }) => {
  await add(page, COURSES[0]);
  await add(page, COURSES[2]);
  const change = page.getByRole("complementary").getByRole("button", { name: /^Change the/ });
  const other = page.getByRole("button", { name: `${COURSES[0]}, sections and options` });
  const own = classes(page, COURSES[2]).first();
  await own.click();
  await expect(change.first()).toBeVisible();
  await expect(other).toBeVisible();
  await own.click();
  await expect(change).toHaveCount(0);

  await own.click();
  await expect(change.first()).toBeVisible();
  const week = await page.getByTestId("week").boundingBox();
  if (!week) throw new Error("No week");
  await page.mouse.click(week.x + week.width * 0.9, week.y + week.height - 8);
  await expect(change).toHaveCount(0);
});

/** Waits until everything has arrived where it goes. */
const still = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => document.getAnimations().every((a) => a.playState !== "running")),
    )
    .toBe(true);

test("a course opens under its row, which does not move", async ({ page }) => {
  await add(page, COURSES[0]);
  await add(page, COURSES[2]);
  const side = page.getByRole("complementary");
  const remove = side.getByRole("button", { name: `Remove: ${COURSES[0]}` });
  const row = side.getByRole("button", { name: `${COURSES[0]}, sections and options` });
  await still(page);
  const before = [await remove.boundingBox(), await row.boundingBox()];
  await row.click();
  await expect(side.getByRole("button", { name: /^Change the/ }).first()).toBeVisible();
  await still(page);
  expect([await remove.boundingBox(), await row.boundingBox()]).toEqual(before);

  await side.getByRole("button", { name: "Swap course" }).click();
  const search = side.getByRole("searchbox", { name: "Swap for another course" });
  await expect(search).toBeVisible();
  await still(page);
  expect([await remove.boundingBox(), await row.boundingBox()]).toEqual(before);

  // What is found takes the place of the suggestions, and nothing else opens.
  await search.fill(COURSES[1]);
  await expect(side.getByRole("listitem").filter({ hasText: COURSES[1] }).first()).toBeVisible();
  await expect(page.getByRole("listbox")).toHaveCount(0);

  await side.getByRole("button", { name: `Close: ${COURSES[0]}` }).click();
  await expect(side.getByRole("button", { name: "Swap course" })).toHaveCount(0);
  await expect(row).toBeVisible();
});

test("a course can be swapped for another", async ({ page }) => {
  await add(page, COURSES[0]);
  const side = page.getByRole("complementary");
  await side.getByRole("button", { name: `Swap for another course: ${COURSES[0]}` }).click();
  const other = side.getByRole("listitem").getByRole("button", { name: /^PSY 1102/ });
  await expect(other).toBeEnabled();
  await other.click();
  await expect(classes(page, COURSES[1]).first()).toBeVisible();
  await expect(classes(page, COURSES[0])).toHaveCount(0);
});

test("a list of choices works with the keyboard alone", async ({ page }) => {
  const term = page.getByRole("combobox", { name: "Term" });
  const before = await term.innerText();
  await term.press("Enter");
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toBeHidden();
  await expect(term).toBeFocused();
  await expect(term).not.toHaveText(before);
});

test("the colours change with the button", async ({ page }) => {
  const paper = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const button = page.getByRole("button", { name: "Switch between light and dark" });
  const icon = await button.innerHTML();
  const before = await paper();
  await button.click();
  await expect.poll(paper).not.toBe(before);
  expect(await button.innerHTML()).not.toBe(icon);
});

test("the colours change back when the button is pressed again meanwhile", async ({ page }) => {
  const paper = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const isMoving = () =>
    page.evaluate(() => document.documentElement.matches(":active-view-transition"));
  const box = await page
    .getByRole("button", { name: "Switch between light and dark" })
    .boundingBox();
  if (!box) throw new Error("No button");
  const press = () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const before = await paper();
  await press();
  await expect.poll(paper).not.toBe(before);
  await press();
  expect(await isMoving()).toBe(true);
  await expect.poll(isMoving).toBe(false);
  expect(await paper()).toBe(before);
});

test("says what is in the way when nothing fits, and removes it", async ({ page }) => {
  await add(page, COURSES[0]);
  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("button", { name: "Block a time" }).click();
  await page.getByRole("combobox", { name: "To" }).click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.getByRole("combobox", { name: "From" }).click();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]) {
    await page.getByRole("combobox", { name: "Day" }).click();
    await page.getByRole("option", { name: day }).click();
    await page.getByRole("button", { name: "Block", exact: true }).click();
    await page.getByRole("button", { name: "Block a time" }).click();
  }
  const note = page.getByRole("alert");
  await expect(note).toContainText(/PSY.1101 always overlaps a time you blocked/);
  await note.getByRole("button", { name: "Clear blocked time" }).click();
  await expect(note).toHaveCount(0);
  await expect(classes(page, COURSES[0]).first()).toBeVisible();
});

test("fills the term with what the degree needs, in one step", async ({ page }) => {
  await page.goto("/schedule");
  const fill = page.getByRole("button", { name: "Fill my term" });
  await expect(page.getByRole("button", { name: "Pick an elective" })).toBeVisible();
  await expect(fill).toHaveCount(0);

  await page.goto("/degree");
  await page.getByRole("combobox", { name: /Search programs/ }).fill("Computer Science");
  await page.getByRole("option", { name: "Honours BSc Computer Science", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("0 of 120 credits done");
  await page.goto("/schedule");
  await fill.click();
  await expect(page.getByText("5 courses · 15 credits")).toBeVisible();
  await expect(fill).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(fill).toBeEnabled();
});
