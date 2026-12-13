import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("a visitor can request a reset and recover from an incomplete link", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send reset link" })).toBeEnabled();
  await page.getByLabel("Email", { exact: true }).fill("no-recovery-account@example.test");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("If the account can be recovered");

  await page.goto("/reset-password");
  await expect(page.getByRole("alert").filter({ hasText: "This password reset link is incomplete." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/forgot-password");
});

test("a candidate reviews and confirms account closure and is signed out", async ({ page }) => {
  const password = "Rehearsal-account-123!";
  await page.goto("/register");
  const register = page.getByRole("button", { name: "Create account", exact: true });
  await expect(register).toBeEnabled();
  await page.getByLabel("Name", { exact: true }).fill("Synthetic closure candidate");
  await page.getByLabel("Email", { exact: true }).fill(`${randomUUID()}@jobboard.test`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await register.click();
  await expect(page).toHaveURL("/jobseeker/browse");
  await page.getByRole("button", { name: "Account settings" }).click();
  const closure = page.getByRole("region", { name: "Close candidate account" });
  await closure.getByRole("button", { name: "Review account closure" }).click();
  await expect(closure.getByText(/Open applications 0/)).toBeVisible();
  const close = closure.getByRole("button", { name: "Close candidate account" });
  await expect(close).toBeDisabled();
  await closure.getByLabel("Password to close account").fill(password);
  await closure.getByRole("checkbox", { name: "I understand that account closure is permanent." }).check();
  await close.click();
  await expect(page).toHaveURL("/login");
  await page.goto("/jobseeker/applications");
  await expect(page).toHaveURL(/\/login\?next=/);
});
