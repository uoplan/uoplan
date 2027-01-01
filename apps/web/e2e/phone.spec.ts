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
      innerHeight - document.querySelector("#tabs")!.getBoundingClientRect().bottom,
      document.querySelector("[role=listbox]")!.getBoundingClientRect().bottom <=
        document.querySelector("#tabs")!.getBoundingClientRect().top,
    ]);
  await expect.poll(bottoms).toEqual([10, true]);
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

test("nothing shows under the footer", async ({ page }) => {
  await page.goto("/features");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => scrollTo(0, 1e6));
  const ends = () =>
    page.evaluate(() => {
      const { bottom } = document.querySelector("footer")!.getBoundingClientRect();
      const last = document.querySelector('footer a[href="/terms"]')!.getBoundingClientRect();
      const tabs = document.querySelector("#tabs")!.getBoundingClientRect();
      return [Math.abs(bottom - innerHeight) < 1, last.bottom <= tabs.top];
    });
  await expect.poll(ends).toEqual([true, true]);
});

test("a course below the week can be removed", async ({ page }) => {
  await page.goto("/explore/course/psy1101");
  const add = page.getByRole("button", { name: "Add to timetable" });
  const course = page.getByRole("button", { name: "PSY 1101", exact: true });
  const tabs = page.getByRole("navigation", { name: "Main" });
  await add.tap();
  await tabs.getByRole("link", { name: "Timetable", exact: true }).tap();
  await course.tap();
  await page.getByRole("button", { name: "Remove", exact: true }).tap();
  await expect(course).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).first().tap();
  await page.getByRole("button", { name: "Remove: PSY 1101" }).tap();
  await expect(course).toBeHidden();
});

for (const how of ["covers", "shortens"]) {
  test(`the tabs go away while the keyboard ${how} the page`, async ({ page }) => {
    await page.goto("/");
    const tabs = page.getByRole("navigation", { name: "Main" });
    const { height } = page.viewportSize()!;
    // What a browser reports as the keyboard opens and closes.
    const resize = (to: number) =>
      page.evaluate(
        ([to, isShorter]) => {
          const view = window.visualViewport!;
          Object.defineProperty(view, "height", { value: to, configurable: true });
          if (isShorter)
            Object.defineProperty(window, "innerHeight", { value: to, configurable: true });
          view.dispatchEvent(new Event("resize"));
        },
        [to, how === "shortens"] as const,
      );
    await expect(tabs).toBeVisible();
    await page.getByRole("combobox", { name: /course/i }).tap();
    await expect(tabs).toBeVisible();
    await resize(height - 330);
    await expect(tabs).toBeHidden();
    await resize(height);
    await expect(tabs).toBeVisible();
    // A browser bar that comes back is no keyboard.
    await resize(height - 90);
    await expect(tabs).toBeVisible();
  });
}

test("matches stay when the keyboard is put away, until a tap elsewhere", async ({ page }) => {
  await page.goto("/");
  const field = page.getByRole("combobox", { name: /course/i });
  const option = page.getByRole("option", { name: /^PSY 1101/ });
  await field.tap();
  await field.fill("psy 1101");
  await field.blur();
  await page.waitForTimeout(300);
  await expect(option).toBeVisible();
  await page.getByRole("heading", { level: 1 }).tap();
  await expect(option).toBeHidden();
  await field.tap();
  await expect(option).toBeVisible();
  await field.blur();
  await option.tap();
  await expect(page).toHaveURL(/\/explore\/course\/psy1101$/);
});

test("a tap picks a match where a tap is also a press of the mouse", async ({ page }) => {
  // As if nothing could keep a press from moving the focus, like on an iPhone.
  await page.addInitScript(() => {
    const { preventDefault } = Event.prototype;
    Event.prototype.preventDefault = function () {
      if (!["pointerdown", "mousedown"].includes(this.type)) preventDefault.call(this);
    };
  });
  await page.goto("/");
  const field = page.getByRole("combobox", { name: /course/i });
  await field.tap();
  await field.fill("psy 1101");
  await page.getByRole("option", { name: /^PSY 1101/ }).tap();
  await expect(page).toHaveURL(/\/explore\/course\/psy1101$/);
});

test("a press on a match leaves the focus in the field", async ({ page }) => {
  await page.addInitScript(() => {
    PointerEvent.prototype.preventDefault = () => {};
  });
  await page.goto("/");
  const field = page.getByRole("combobox", { name: /course/i });
  await field.tap();
  await field.fill("psy 1101");
  await page.getByRole("option", { name: /^PSY 1101/ }).hover();
  await page.mouse.down();
  await expect(field).toBeFocused();
});
