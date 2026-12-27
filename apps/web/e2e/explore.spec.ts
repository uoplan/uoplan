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

test("the bar can be used after the other theme", async ({ page }) => {
  await page.goto("/explore");
  const bar = page.locator("#bar");
  await bar.getByRole("button", { name: "Switch between light and dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.waitForFunction(() => !document.documentElement.matches(":active-view-transition"));
  await bar.getByRole("link", { name: "Degree", exact: true }).click();
  await expect(page).toHaveURL("/degree");
  // A transition that never ends would lie over the page.
  await page.waitForFunction(() => !document.documentElement.matches(":active-view-transition"));
  await bar.getByRole("link", { name: "Courses", exact: true }).click();
  await expect(page).toHaveURL("/explore");
});

test("a requirement leads to the courses of its levels only", async ({ page }) => {
  await page.goto("/degree");
  await page.getByRole("combobox", { name: /Search programs/ }).fill("Minor in Physics");
  await page.getByRole("option", { name: "Minor in Physics", exact: true }).click();
  await page.getByRole("button", { name: /^Optional courses/ }).click();
  await page
    .getByRole("button", { name: /PHY.* 3000/ })
    .first()
    .click();
  await page.getByRole("link", { name: "Browse PHY courses" }).first().click();
  await expect(page.getByRole("button", { name: /^Stop showing only 3000.* level/ })).toBeVisible();
  const links = page.locator('main a[href*="/course/"]');
  await expect(links.first()).toBeVisible();
  for (const link of await links.all()) await expect(link).toHaveAttribute("href", /phy[3-9]/);
});

test("a professor's grades in a course can be seen term by term", async ({ page }) => {
  await page.goto("/explore/professor/najwa-haddad");
  const card = page.getByRole("article").filter({ hasText: "PSY 1101" });
  await expect(card.getByText("All terms")).toBeVisible();
  const chart = card.getByRole("img");
  const all = await chart.getAttribute("aria-label");
  const term = card.getByRole("button", { name: /^Fall 2019, / });
  await term.click();
  await expect(term).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  await expect(card.getByText("Fall 2019")).toBeVisible();
  await expect(chart).not.toHaveAttribute("aria-label", all!);
  await term.click();
  await page.mouse.move(0, 0);
  await expect(card.getByText("All terms")).toBeVisible();
  // So does a click anywhere else.
  await term.click();
  await expect(term).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("heading", { level: 1 }).click();
  await expect(card.getByText("All terms")).toBeVisible();
  // The rest of the card still opens the course.
  const { x, y } = (await card.getByText("All terms").boundingBox())!;
  await page.mouse.click(x + 5, y + 5);
  await expect(page).toHaveURL(/\/explore\/course\/psy-?1101/);
});

test("the grades of a course can be seen term by term", async ({ page }) => {
  await page.goto("/explore/course/psy1101");
  const terms = page.getByRole("group", { name: "Grades by term" });
  const card = page.locator("section").filter({ has: terms });
  await expect(card.getByText("All terms")).toBeVisible();
  const chart = card.getByRole("img");
  const all = await chart.getAttribute("aria-label");
  const { height } = (await card.boundingBox())!;
  // The same terms for every course, also those without grades.
  await expect(terms.getByRole("button").first()).toHaveAccessibleName(/^Summer 2017, /);
  const term = terms.getByRole("button", { disabled: false }).first();
  const [name] = (await term.getAttribute("aria-label"))!.split(",");
  await term.click();
  await page.mouse.move(0, 0);
  await expect(card.getByText(name, { exact: true })).toBeVisible();
  await expect(chart).not.toHaveAttribute("aria-label", all!);
  expect((await card.boundingBox())!.height).toBe(height);
  await page.getByRole("heading", { level: 1 }).click();
  await expect(card.getByText("All terms")).toBeVisible();
});

test("shows only courses that can be taken online", async ({ page }) => {
  await page.goto("/explore");
  await page.getByRole("button", { name: /^More filters/ }).click();
  await page.getByRole("button", { name: "Online" }).click();
  await expect(page.getByRole("status").filter({ hasText: /\d+\+? courses/ })).toBeVisible();
});

test("the answers of students can be seen term by term", async ({ page }) => {
  await page.goto("/explore/course/psy1101");
  const terms = page.getByRole("group", { name: "Answers by term" });
  await expect(terms).toBeVisible();
  const card = page.locator("section").filter({ has: terms });
  await expect(card.getByText("All terms")).toBeVisible();
  const first = terms.getByRole("button", { disabled: false }).first();
  const [name] = (await first.getAttribute("aria-label"))!.split(",");
  await first.click();
  await expect(card.getByText(name, { exact: true })).toBeVisible();
  await page.mouse.move(0, 0);
  await first.click();
  await page.mouse.move(0, 0);
  await expect(card.getByText("All terms")).toBeVisible();
  // So does a click anywhere else, in the card or out of it.
  for (const name of ["What students say", /Introduction to/]) {
    await first.click();
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("heading", { name }).first().click();
    await expect(card.getByText("All terms")).toBeVisible();
  }
});

test("the main search opens a course", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("combobox", { name: /course/i }).fill("PSY 1101");
  await page.getByRole("option", { name: /^PSY 1101/ }).click();
  await expect(page).toHaveURL(/\/explore\/course\/psy-?1101$/);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Timetable", exact: true })
    .first()
    .click();
  // It may still be suggested there.
  await expect(page.getByRole("button", { name: /^PSY 1102/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "PSY 1101, sections and options" })).toHaveCount(0);
});

test("a course picked on a slow connection says so until its page is there", async ({ page }) => {
  let arrive = () => {};
  const slow = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  await page.route(/assets\/CoursePage[^/]*\.js/, async (route) => {
    await slow;
    await route.continue();
  });
  await page.goto("/");
  await page.getByRole("combobox", { name: /course/i }).fill("PSY 1101");
  const option = page.getByRole("option", { name: /^PSY 1101/ });
  await option.click();
  await expect(option).toHaveAttribute("aria-busy", "true");
  arrive();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("PSY 1101");
});

test("a page opened before two new releases still goes on", async ({ page }) => {
  await page.goto("/explore");
  // It was reloaded for the first of them a while ago.
  await page.evaluate(() => sessionStorage.setItem("uoplan.reloaded", "1"));
  let isOld = true;
  await page.route(/assets\/Degree[^/]*\.js/, (route) =>
    isOld ? route.fulfill({ contentType: "text/html", body: "<!doctype html>" }) : route.continue(),
  );
  page.on("load", () => {
    isOld = false;
  });
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Degree", exact: true })
    .first()
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/degree/i);
});

test("the grades of a professor with one course fill their card", async ({ page }) => {
  await page.goto("/explore/professor/vida-dujmovic");
  const card = page.getByRole("article").filter({ hasText: "ITI 1120" });
  const title = (await card.getByText("Introduction to Computing I").boundingBox())!;
  const terms = (await card.getByText("All terms").boundingBox())!;
  expect(terms.y - title.y - title.height).toBeLessThan(40);
});
