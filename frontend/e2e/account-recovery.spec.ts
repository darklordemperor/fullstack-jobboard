import { expect, test } from "@playwright/test";

test("a visitor can request a reset and recover from an incomplete link", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill("no-recovery-account@example.test");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("If the account can be recovered");

  await page.goto("/reset-password");
  await expect(page.getByRole("alert").filter({ hasText: "This password reset link is incomplete." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/forgot-password");
});
