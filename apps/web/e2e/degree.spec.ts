import { expect, test } from "@playwright/test";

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
