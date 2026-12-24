import { expect, test } from "@playwright/test";
import { pdf } from "../../../packages/exchange/fixtures/pdf.ts";

test("a chosen degree shows what is left and suggests courses that fit it", async ({ page }) => {
  await page.goto("/degree");
  await page.getByRole("main").getByRole("button", { name: "Set your degree" }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("searchbox")
    .or(dialog.getByRole("textbox"))
    .first()
    .fill("Computer Science");
  await dialog.getByRole("button", { name: "Honours BSc Computer Science", exact: true }).click();
  await dialog.getByRole("button").last().click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("0 of 120 credits done");
  await expect(page.getByText("Required courses")).toBeVisible();

  const next = page.getByRole("button", { name: /MAT 1341/ }).first();
  await next.click();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "MAT 1341, sections and options" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: /Computer Science, 2026/ })).toBeVisible();
});

test("a transcript fills in the courses that are done", async ({ page }) => {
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

  await page.goto("/degree");
  await page.getByRole("main").getByRole("button", { name: "Set your degree" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("input[type=file]").setInputFiles({
    name: "transcript.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(pdf(items)),
  });
  await expect(dialog.getByText(/2 passed courses/)).toBeVisible();
});
