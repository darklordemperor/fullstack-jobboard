import { expect, test } from "@playwright/test";

const roles = [
  { email: "seeker@jobboard.com", home: "/jobseeker/browse", blocked: "/admin/dashboard", heading: "Platform dashboard" },
  { email: "employer@jobboard.com", home: "/employer/jobs", blocked: "/jobseeker/browse", heading: "Browse Jobs" },
  { email: "admin@jobboard.com", home: "/admin/dashboard", blocked: "/employer/jobs", heading: "Manage job posts" },
];

for (const { email, home, blocked, heading } of roles) {
  test(`${home} account redirects from ${blocked} without showing its page`, async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill("password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === home);

    const sessionRequested = Promise.withResolvers<void>();
    const pending = Promise.withResolvers<void>();
    await page.route("**/api/v1/auth/me", async (route) => {
      sessionRequested.resolve();
      await pending.promise;
      await route.continue();
    });

    try {
      await page.goto(blocked);
      await sessionRequested.promise;
      await expect(page.getByRole("heading", { name: heading, exact: true })).toHaveCount(0);
      await expect(page.getByText("Checking your session…", { exact: true })).toBeVisible();
      pending.resolve();

      await expect(page).toHaveURL((url) => url.pathname === home);
      await expect(page.getByRole("heading", { name: heading, exact: true })).toHaveCount(0);
    } finally {
      pending.resolve();
    }
  });
}
