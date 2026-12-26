import { expect, test } from "@playwright/test";
import { pdf } from "../../../packages/exchange/fixtures/pdf.ts";

test("a chosen degree shows what is left and suggests courses that fit it", async ({ page }) => {
  await page.goto("/degree");
  await page.getByRole("combobox", { name: /Search programs/ }).fill("Computer Science");
  await page.getByRole("option", { name: "Honours BSc Computer Science", exact: true }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("0 of 120 credits done");
  await expect(page.getByText("Required courses")).toBeVisible();

  await page.getByRole("combobox", { name: "Add a course you passed" }).fill("ITI 1120");
  await page.getByRole("option", { name: /^ITI 1120/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("3 of 120 credits done");

  const next = page.getByRole("button", { name: /MAT 1341/ }).first();
  await next.click();
  await page.goto("/schedule");
  await expect(page.getByRole("button", { name: "MAT 1341, sections and options" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("link", { name: /Computer Science, 2026/ })).toBeVisible();
});

test("a degree can be found by its faculty", async ({ page }) => {
  await page.goto("/degree");
  await page.getByRole("button", { name: /Faculty of Science/ }).click();
  await expect(page.getByRole("heading", { name: "Faculty of Science" })).toBeFocused();
  await page.getByRole("button", { name: "All faculties" }).click();
  await page.getByRole("button", { name: /Faculty of Science/ }).click();
  await page.getByRole("button", { name: /^Biology/ }).click();
  await page.getByRole("button", { name: "Plant Science Option" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("0 of 120 credits done");
  await expect(page.getByText(/Biology.*Plant Science/).first()).toBeAttached();
});

/** What a file input gets: ITI 1120 and MAT 1341, passed in 2024. */
function transcript() {
  const rows = [
    ["Start of Transcript"],
    ["2024 Fall Term"],
    ["Course", "Description", "Grade", "Earned", "Average", "Size"],
    ["ITI", "1120", "Computing I", "A", "3.00", "B", "240"],
    ["MAT", "1341", "Linear Algebra", "B+", "3.00", "B", "240"],
  ];
  const items = rows.flatMap((cells, row) =>
    cells.map((text, column) => ({ text, x: 40 + column * 95, y: 40 + row * 20 })),
  );
  return {
    name: "transcript.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(pdf(items)),
  };
}

test("a transcript fills in the courses that are done", async ({ page }) => {
  await page.goto("/degree");
  await page.locator("input[type=file]").setInputFiles(transcript());
  await expect(page.getByText(/2 passed courses/)).toBeVisible();
  // This one names no program, so its courses wait for one.
  await page.getByRole("combobox", { name: /Search programs/ }).fill("Computer Science");
  await page.getByRole("option", { name: "Honours BSc Computer Science", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("6 of 120 credits done");

  // Where a course counts is changed under the course itself.
  await page.getByText("Required courses").click();
  const move = page.getByRole("button", { name: "Count ITI 1120 toward something else" });
  await move.click();
  await expect(page.getByRole("heading", { name: /What should ITI 1120/ })).toBeVisible();
  await expect(page.getByText("MAT 1341").first()).toBeVisible();
  await page.getByRole("button", { name: /The best fit/ }).click();
  await expect(page.getByRole("heading", { name: /What should/ })).toHaveCount(0);
});

test("a course is planned for a later term on the page itself", async ({ page }) => {
  await page.goto("/degree");
  await page.getByRole("combobox", { name: /Search programs/ }).fill("Computer Science");
  await page.getByRole("option", { name: "Honours BSc Computer Science", exact: true }).click();
  await page.getByRole("button", { name: "Add a course" }).first().click();
  const search = page.getByRole("combobox", { name: "Code or name" });
  await expect(search).toBeFocused();
  await search.fill("CSI 2110");
  await page.getByRole("option", { name: /CSI 2110/ }).click();
  await expect(page.getByRole("button", { name: "Remove CSI 2110" })).toBeVisible();
  await expect(page.getByText(/^Needs .* first$/)).toBeVisible();
  await search.press("Escape");
  await expect(search).toBeHidden();
  await expect(page.getByRole("button", { name: "Add a course" }).first()).toBeVisible();
});

test("a transcript can be added to a degree that is already set", async ({ page }) => {
  await page.goto("/degree");
  await page.getByRole("combobox", { name: /Search programs/ }).fill("Computer Science");
  await page.getByRole("option", { name: "Honours BSc Computer Science", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("0 of 120 credits done");
  await page.reload();
  await page.getByLabel("Upload transcript").setInputFiles(transcript());
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("6 of 120 credits done");
  await expect(page.getByText("Found 2 passed courses.")).toBeVisible();
});
