import { expect, test } from "@playwright/test";
import type { components } from "../src/infrastructure/http/generated/openapi";

test("employer listing counts wait for the API", async ({ page }) => {
  const listingsUrl = "**/api/v1/employer/job-listings?*";
  const pending = Promise.withResolvers<void>();

  await page.route(listingsUrl, async (route) => {
    await pending.promise;
    await route.continue();
  });

  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("employer@jobboard.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/employer\/jobs$/);

  const allListings = page.getByRole("button", { name: /^All listings\b/ });
  const loading = page.getByRole("status").filter({ hasText: "Loading job listings" });
  try {
    await expect(allListings).toBeVisible();
    await expect(allListings).not.toContainText(/\d/);
    await expect(loading).toBeVisible();

    const listingsResponse = page.waitForResponse(
      (received) => new URL(received.url()).pathname === "/api/v1/employer/job-listings",
    );
    pending.resolve();

    const response = await listingsResponse;
    expect(response.ok()).toBe(true);
    const { data }: components["schemas"]["EmployerJobListingCollectionEnvelope"] =
      await response.json();
    await expect(allListings.getByText(String(data.counts.total), { exact: true })).toBeVisible();
    await expect(loading).toBeHidden();
  } finally {
    pending.resolve();
  }
});
