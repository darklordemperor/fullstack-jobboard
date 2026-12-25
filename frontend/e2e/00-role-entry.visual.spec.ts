import { expect, test } from "@playwright/test";

const workspaces = [
  { role: "jobseeker", email: "seeker@jobboard.com", path: "/jobseeker/browse", heading: "Browse Jobs" },
  { role: "employer", email: "employer@jobboard.com", path: "/employer/jobs", heading: "Manage job posts" },
  { role: "admin", email: "admin@jobboard.com", path: "/admin/dashboard", heading: "Platform dashboard" },
] as const;

const viewports = [
  { label: "desktop", width: 1440, height: 900 },
  { label: "mobile", width: 390, height: 844 },
];

for (const workspace of workspaces) {
  for (const { label, width, height } of viewports) {
    test(`${workspace.role} entry screen at ${label} size`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      // Playwright stops CSS animations, but the charts draw themselves with JavaScript.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/login");
      await page.getByLabel("Email", { exact: true }).fill(workspace.email);
      await page.getByLabel("Password", { exact: true }).fill("password");
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page).toHaveURL(workspace.path);
      await expect(page.getByRole("heading", { name: workspace.heading, exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Account settings", exact: true })).toBeVisible();

      if (workspace.role === "jobseeker") {
        await expect(page.getByRole("link", { name: "View role" }).first()).toBeVisible();
      } else if (workspace.role === "employer") {
        await expect(page.getByRole("link", { name: "Workspace hiring report" })).toBeVisible();
        await expect(page.getByRole("row").nth(1)).toBeAttached();
      } else {
        await expect(page.getByRole("heading", { name: "Platform user directory" })).toBeAttached();
      }

      await page.evaluate(() => document.fonts.ready);
      await page.mouse.move(0, 0);
      await expect(page).toHaveScreenshot(`${workspace.role}-${label}.png`, {
        stylePath: "e2e/visual-screenshot.css",
        mask: [
          page.locator("time"),
          page.getByText(/^Posted (today|yesterday|\d+ days ago)$/),
          page.getByText(/^Generated .+ \(UTC\)$/),
          page.getByRole("cell").filter({ hasText: /^(?:\d{1,2} [A-Z][a-z]{2} \d{4}|[A-Z][a-z]{2} \d{1,2}, \d{4})$/ }),
        ],
        maskColor: "#e2e8f0",
      });
    });
  }
}
