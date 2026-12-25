import { expect, test } from "@playwright/test";

test("an employer sees what closing changes, closes the account and cannot sign in again", async ({ page }) => {
  const email = `closing-${Date.now()}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Name", { exact: true }).fill("Closing Company");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password-for-tests");
  await page.getByLabel("Confirm password", { exact: true }).fill("password-for-tests");
  await page.getByLabel("Account role").selectOption("employer");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(/\/employer\//);

  await page.getByRole("button", { name: "Account settings", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Review account closure" }).click();
  await expect(dialog.getByText(/Published jobs to close 0/)).toBeVisible();
  await dialog.getByLabel("Why are you closing the account? (optional)").selectOption({ label: "Hiring is finished" });
  await dialog.getByLabel("Password to close account").fill("password-for-tests");
  await dialog.getByRole("checkbox", { name: "I understand that account closure is permanent." }).check();
  await dialog.getByRole("button", { name: "Close employer account" }).click();

  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password-for-tests");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("The provided credentials do not match our records.").first()).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("an admin sees the closed accounts as monthly totals", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("admin@jobboard.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/admin/dashboard");
  const totals = page.getByRole("region", { name: "Closed employer accounts by month" });
  await expect(totals.getByRole("cell", { name: /Hiring is finished \([1-9]\d*\)/ })).toBeVisible();
  await expect(totals).not.toContainText("Closing Company");
});
