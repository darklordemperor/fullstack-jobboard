import { expect, test } from "@playwright/test";
import type { components } from "../src/infrastructure/http/generated/openapi";

test("employer applicant counts wait for the API", async ({ page }) => {
  const pending = Promise.withResolvers<void>();
  await page.route(/\/api\/v1\/employer\/job-listings\/\d+\/applications\?/, async (route) => {
    await pending.promise;
    await route.continue();
  });

  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("employer@jobboard.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/employer\/jobs$/);

  try {
    const applicants = page.getByRole("link", { name: /^Applicants \(\d+\)$/ }).first();
    await expect(applicants).toBeVisible();
    await applicants.click();
    const total = page.getByText("Total", { exact: true }).locator("..");
    const loading = page.getByRole("status").filter({ hasText: "Loading applications" });
    await expect(total).toBeVisible();
    await expect(total).not.toContainText(/\d/);
    await expect(loading).toBeVisible();

    const response = page.waitForResponse(
      (received) => /\/api\/v1\/employer\/job-listings\/\d+\/applications$/.test(new URL(received.url()).pathname),
    );
    pending.resolve();
    const received = await response;
    expect(received.ok()).toBe(true);
    const { data }: components["schemas"]["JobApplicationCollectionEnvelope"] = await received.json();
    await expect(total.getByText(String(data.counts.total), { exact: true })).toBeVisible();
    await expect(loading).toBeHidden();
  } finally {
    pending.resolve();
  }
});
