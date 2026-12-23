import { expect, test } from "@playwright/test";

const pages = [
  { role: "seeker", path: "/jobseeker/resumes", label: "Loading your resumes…" },
  { role: "seeker", path: "/jobseeker/applications", label: "Loading applications…" },
  { role: "employer", path: "/employer/team", label: "Loading recruiting team…" },
  { role: "employer", path: "/employer/interviews", label: "Loading interviews…" },
  { role: "admin", path: "/admin/listing-reports", label: "Loading reports…" },
] as const;

for (const { role, path, label } of pages) {
  test(`${path} shows a skeleton until its data arrives`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(`${role}@jobboard.com`);
    await page.getByLabel("Password", { exact: true }).fill("password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL(/\/(jobseeker|employer|admin)\//);

    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/api/v1/**", async (route) => {
      if (!/\/(me|user)(\?|$)/.test(route.request().url())) await held;
      await route.continue();
    });
    await page.goto(path);

    const skeleton = page.getByRole("status").filter({ hasText: label });
    await expect(skeleton).toHaveCount(1);
    await expect(skeleton.locator("[aria-hidden=true]").first()).toHaveCSS("animation-name", "none");

    release();
    await expect(skeleton).toHaveCount(0);
  });
}
