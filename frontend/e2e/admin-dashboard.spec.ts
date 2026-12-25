import { expect, test, type Page } from "@playwright/test";

const disposableUser = {
  name: "Admin E2E Candidate",
  email: `admin-e2e-candidate-${Date.now()}@example.com`,
  password: "password123",
};

async function signIn(page: Page, email: string, password = "password"): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  const loginResponse = page.waitForResponse(
    (response) => response.url().includes("/api/v1/auth/login") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  expect((await loginResponse).ok()).toBe(true);
}

async function registerDisposableCandidate(page: Page): Promise<void> {
  await page.goto("/register");
  await page.getByLabel("Name", { exact: true }).fill(disposableUser.name);
  await page.getByLabel("Email", { exact: true }).fill(disposableUser.email);
  await page.getByLabel("Password", { exact: true }).fill(disposableUser.password);
  await page.getByLabel("Confirm password", { exact: true }).fill(disposableUser.password);
  const registrationResponse = page.waitForResponse(
    (response) => response.url().includes("/api/v1/auth/register") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  expect((await registrationResponse).status()).toBe(201);
  await expect(page).toHaveURL(/\/jobseeker\/browse$/);
}

test("admin can view the recent scheduler run and refresh queue status", async ({ page }) => {
  await signIn(page, "admin@jobboard.com");
  await expect(page).toHaveURL("/admin/dashboard");
  await page.getByRole("link", { name: "Operations", exact: true }).click();
  await expect(page).toHaveURL("/admin/operations");
  await expect(page.getByRole("heading", { name: "Failed queue jobs" })).toBeVisible();
  const digest = page.getByRole("list", { name: "Saved search digests run history" });
  await expect(digest.getByText("Latest run · Succeeded")).toBeVisible();
  await expect(digest.getByText("1 sent · 0 failed")).toBeVisible();
  const latest = digest.getByRole("listitem").filter({ hasText: "Latest run · Succeeded" });
  await expect(latest.locator("time[datetime]")).toHaveCount(2);
  const refreshed = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/v1/admin/operations");
  await page.getByRole("button", { name: "Refresh status" }).click();
  expect((await refreshed).ok()).toBe(true);
  const retry = digest.getByRole("button", { name: "Retry failed digests", exact: true });
  await expect(retry).toHaveCount(1);
  await retry.click();
  const confirm = page.getByRole("dialog", { name: "Retry failed digests?" });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Retry failed digests", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: /Retry #\d+ requested/ })).toBeVisible();
  const attempted = digest.getByRole("listitem").filter({ hasText: /Retry #\d+ for run #\d+/ });
  await expect(attempted).toContainText("Latest run · Succeeded");
  await expect(attempted).toContainText("Requested by");
  await expect(attempted).toContainText("1 sent · 0 failed");
  await expect(retry).toHaveCount(0);
});

test("admin reviews analytics and manages a disposable user responsively", async ({ page }) => {
  test.setTimeout(120_000);
  await registerDisposableCandidate(page);

  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/jobseeker\/browse$/);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login(?:\?|$)/);
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();

  await signIn(page, "admin@jobboard.com");
  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Platform dashboard" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Platform growth" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Platform user directory" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Admin audit log" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "User distribution" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();

  for (const metric of [
    "Total users",
    "Employers",
    "Jobseekers",
    "Job listings",
    "Applications today",
    "Hires this month",
  ]) {
    await expect(page.getByText(metric, { exact: true }).first()).toBeVisible();
  }

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV report" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^jobboard-admin-report-\d{4}-\d{2}-\d{2}\.csv$/);

  const search = page.getByLabel("Search users by name or email");
  // The delayed search reloads the table, so wait for it before using a row.
  const searched = page.waitForResponse((response) => response.url().includes("/api/v1/admin/users?search="));
  await search.fill(disposableUser.email);
  await searched;
  const userDirectoryRegion = page.getByRole("region", {
    name: "Registered platform users directory",
  });
  let userRow = userDirectoryRegion.getByRole("row").filter({ hasText: disposableUser.email });
  await expect(userRow).toBeVisible();
  await expect(userRow).toContainText("Jobseeker");
  await expect(userRow).toContainText("Pending");

  await page.getByLabel("Filter users by role").selectOption("jobseeker");
  await page.getByLabel("Filter users by verification status").selectOption("unverified");
  await expect(userRow).toBeVisible();

  await page.getByLabel("Filter users by role").selectOption("");
  await page.getByLabel("Filter users by verification status").selectOption("");
  await expect(userRow).toBeVisible();

  await userRow.getByLabel(`Change role for ${disposableUser.name}`).selectOption("employer");
  let dialog = page.getByRole("dialog", { name: `Change Role for ${disposableUser.name}` });
  await expect(dialog).toBeVisible();
  const roleChangeResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/admin/users/") &&
      response.request().method() === "PATCH",
  );
  const roleAuditResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/admin/audit-entries") &&
      response.request().method() === "GET",
  );
  await dialog.getByRole("button", { name: "Confirm Role Change" }).click();
  expect((await roleChangeResponse).ok()).toBe(true);
  expect((await roleAuditResponse).ok()).toBe(true);
  userRow = userDirectoryRegion.getByRole("row").filter({ hasText: disposableUser.email });
  await expect(userRow).toContainText("Employer");
  const auditRegion = page.getByRole("region", { name: "Immutable admin audit history" });
  await expect(
    auditRegion.getByRole("row").filter({ hasText: disposableUser.email }).filter({ hasText: "Role changed" }),
  ).toBeVisible();

  await userRow.getByRole("button", { name: "Suspend", exact: true }).click();
  dialog = page.getByRole("dialog", { name: `Suspend ${disposableUser.name}` });
  await expect(dialog).toBeVisible();
  const suspensionResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/admin/users/") &&
      response.request().method() === "PATCH",
  );
  const suspensionAuditResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/admin/audit-entries") &&
      response.request().method() === "GET",
  );
  await dialog.getByRole("button", { name: "Suspend Account" }).click();
  expect((await suspensionResponse).ok()).toBe(true);
  expect((await suspensionAuditResponse).ok()).toBe(true);
  userRow = userDirectoryRegion.getByRole("row").filter({ hasText: disposableUser.email });
  await expect(userRow).toContainText("Suspended");
  await expect(userRow.getByRole("button", { name: "Reactivate" })).toBeVisible();

  await userRow.getByRole("button", { name: "Reactivate" }).click();
  dialog = page.getByRole("dialog", { name: `Reactivate ${disposableUser.name}` });
  const reactivationResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/admin/users/") &&
      response.request().method() === "PATCH",
  );
  const reactivationAuditResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/admin/audit-entries") &&
      response.request().method() === "GET",
  );
  await dialog.getByRole("button", { name: "Reactivate Account" }).click();
  expect((await reactivationResponse).ok()).toBe(true);
  expect((await reactivationAuditResponse).ok()).toBe(true);
  userRow = userDirectoryRegion.getByRole("row").filter({ hasText: disposableUser.email });
  await expect(userRow).toContainText("Pending");
  await expect(
    auditRegion.getByRole("row").filter({ hasText: disposableUser.email }).filter({ hasText: "User suspended" }),
  ).toBeVisible();
  await expect(
    auditRegion.getByRole("row").filter({ hasText: disposableUser.email }).filter({ hasText: "User reactivated" }),
  ).toBeVisible();

  const refreshedDashboard = page.waitForResponse(
    (response) => response.url().includes("/api/v1/admin/dashboard") && response.ok(),
  );
  await page.getByRole("button", { name: "Refresh data" }).click();
  await refreshedDashboard;
  await expect(page.getByRole("button", { name: "Refresh data" })).toBeEnabled();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Platform dashboard" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Registered platform users directory" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Immutable admin audit history" })).toBeVisible();
  const horizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(horizontalOverflow).toBeLessThanOrEqual(1);
});

test("admin dashboard recovers from a temporary analytics failure", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, "admin@jobboard.com");
  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Platform growth" })).toBeVisible();

  let shouldFail = true;
  await page.route("**/api/v1/admin/dashboard", async (route) => {
    if (shouldFail) {
      shouldFail = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          data: null,
          message: "Temporary analytics outage.",
          errors: null,
        }),
      });
      return;
    }

    await route.continue();
  });

  await page.getByRole("button", { name: "Refresh data" }).click();
  const analyticsAlert = page
    .getByRole("alert")
    .filter({ hasText: "Temporary analytics outage." });
  await expect(analyticsAlert).toBeVisible();

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Platform growth" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh data" })).toBeEnabled();
});
