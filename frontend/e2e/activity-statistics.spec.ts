import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

const isView = (path: RegExp) => (response: { url(): string; request(): { method(): string } }) =>
  path.test(new URL(response.url()).pathname) && response.request().method() !== "GET";

test("views reach the employer and the admin as totals, without a name", async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000);
  const [guest, employer, admin] = await Promise.all(["guest", "employer", "admin"].map(() => browser.newPage({ baseURL })));
  try {
    await signIn(employer, "employer@jobboard.com");
    const job = await employer.evaluate(async () => {
      const response = await fetch("/api/v1/employer/job-listings?status=published&perPage=50", { headers: { Accept: "application/json" } });
      return (await response.json()).data.items[0] as { id: number; title: string };
    });

    const guestView = guest.waitForResponse(isView(/\/job-listings\/\d+\/views$/));
    await guest.goto(`/jobs/${job.id}`);
    expect((await guestView).status()).toBe(200);

    await signIn(page, "seeker@jobboard.com");
    const seekerView = page.waitForResponse(isView(/\/jobseeker\/recent\/\d+$/));
    await page.goto(`/jobseeker/browse/${job.id}`);
    expect((await seekerView).status()).toBe(200);
    await page.goto("/jobseeker/applications");
    await page.getByText("My activity", { exact: true }).click();
    await expect(page.getByText("Employers who replied")).toBeVisible();

    await employer.goto("/employer/analytics");
    const views = employer.getByRole("region", { name: "Job views" }).first();
    const row = views.getByRole("row").filter({ hasText: job.title }).first();
    await expect(row).toBeVisible();
    expect(Number(await row.getByRole("cell").first().textContent())).toBeGreaterThanOrEqual(2);

    await signIn(admin, "admin@jobboard.com");
    await admin.getByRole("link", { name: "Activity", exact: true }).click();
    await expect(admin).toHaveURL("/admin/activity");
    const jobseekers = admin.getByRole("region", { name: "Jobseekers", exact: true });
    await jobseekers.getByRole("button", { name: /^Job views/ }).click();
    await expect(jobseekers.getByRole("img", { name: /^Jobseekers: Job views/ })).toBeVisible();
    const download = admin.waitForEvent("download");
    await admin.getByRole("button", { name: "CSV ↓" }).click();
    expect((await download).suggestedFilename()).toMatch(/^activity-\d{4}-\d\d-\d\d-\d{4}-\d\d-\d\d\.csv$/);
    await admin.setViewportSize({ width: 390, height: 844 });
    expect(await admin.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    await admin.setViewportSize({ width: 1280, height: 900 });
    await admin.goto("/admin/dashboard");
    await admin.getByLabel("Search users by name or email").fill("seeker@jobboard.com");
    await admin.getByRole("row").filter({ hasText: "seeker@jobboard.com" }).getByRole("button", { name: /^Account activity/ }).click();
    const account = admin.getByRole("region", { name: /^Account activity/ });
    await expect(account.getByText("Applications sent")).toBeVisible();
    await expect(account).not.toContainText(job.title);
    await admin.goto("/admin/audit-log");
    await expect(admin.getByText("Account activity opened").first()).toBeVisible();
  } finally {
    await Promise.all([guest, employer, admin].map((opened) => opened.close()));
  }
});
