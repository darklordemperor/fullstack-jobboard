import { expect, test, type Page } from "@playwright/test";
import { openForm } from "./resume";

type Violation = { rule: string; impact: string | null; targets: string[] };
type AxeResults = { violations: { id: string; impact: string | null; nodes: { target: string[]; failureSummary?: string }[] }[] };

// axe-core is installed by eslint-config-next.
const AXE = "node_modules/axe-core/axe.min.js";
const NOTIFICATIONS = '[role="dialog"][aria-label="Notification center"]';
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function signIn(page: Page, email: string, landing: string) {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(landing);
}

async function api<T>(page: Page, path: string): Promise<T> {
  return page.evaluate(async (url) => {
    const response = await fetch("/api/v1" + url, { headers: { Accept: "application/json" }, credentials: "include" });
    if (!response.ok) throw new Error(`${url} returned ${response.status}`);
    return (await response.json()).data;
  }, path);
}

/** Pass the name of an open panel to leave out the page it covers, which has its own check. */
async function scan(page: Page, panel?: string): Promise<Violation[]> {
  await page.addScriptTag({ path: AXE });
  const results = await page.evaluate(
    ({ tags, selector }) => (window as unknown as { axe: { run: (root: Element | Document, options: object) => Promise<AxeResults> } }).axe
      .run(selector ? document.querySelector(selector)! : document, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations"] }),
    { tags: WCAG, selector: panel },
  );
  return results.violations.map(({ id, impact, nodes }) => ({
    rule: id, impact, targets: nodes.map((node) => `${node.target.join(" ")} ${node.failureSummary?.split("\n")[1]?.trim() ?? ""}`),
  }));
}

async function record(page: Page, name: string, found: Record<string, Violation[]>, panel?: string) {
  const violations = await scan(page, panel);
  if (violations.length) found[name] = violations;
}

/** Scan each page in light and dark, with every collapsed section open. */
async function audit(page: Page, paths: string[], signedIn = true) {
  const found: Record<string, Violation[]> = {};
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole("heading").first(), `${path} needs a heading`).toBeVisible();
      expect(new URL(page.url()).pathname, `${path} should not redirect`).toBe(path);
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.querySelectorAll("details").forEach((section) => { section.open = true; }));
      await page.waitForLoadState("networkidle");
      await record(page, `${path} ${colorScheme}`, found);
    }
    if (!signedIn) continue;
    await page.locator("#notification-bell-btn").click();
    await expect(page.getByRole("dialog", { name: "Notification center" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await record(page, `notification center ${colorScheme}`, found, NOTIFICATIONS);
    await page.locator("#notification-bell-btn").click();
    await page.getByRole("button", { name: "Account settings" }).click();
    await expect(page.getByRole("dialog").getByRole("heading").first()).toBeVisible();
    await record(page, `account settings ${colorScheme}`, found);
  }
  await test.info().attach("violations", { body: JSON.stringify(found, null, 2), contentType: "application/json" });
  expect(found).toEqual({});
}

test("signed-out pages meet WCAG A and AA", async ({ page, browser, baseURL }) => {
  test.setTimeout(240_000);
  const employer = await browser.newPage({ baseURL });
  let company: string | null = null;
  try {
    await signIn(employer, "workflow-owner@jobboard.test", "/employer/jobs");
    await employer.goto("/employer/company-profile");
    await employer.getByLabel("Company name").fill("Accessible Company");
    await employer.getByLabel("About the company").fill("This profile lets the accessibility check open a public company page.");
    await employer.getByRole("button", { name: "Save and publish" }).click();
    company = await employer.locator('a[href^="/jobs/companies/"]').getAttribute("href", { timeout: 15_000 });
  } finally {
    await employer.close();
  }
  await page.goto("/jobs");
  const { items } = await api<{ items: { id: number }[] }>(page, "/job-listings");
  await audit(page, [
    "/login", "/register", "/forgot-password", "/reset-password", "/verify-email", "/team-invitation",
    "/jobs", "/jobs/salaries", `/jobs/${items[0].id}`, company!,
  ], false);
});

test("jobseeker pages meet WCAG A and AA", async ({ page, browserName }) => {
  test.setTimeout(240_000);
  await signIn(page, `calendar-${browserName}@jobboard.test`, "/jobseeker/browse");
  const listings = await api<{ items: { id: number }[] }>(page, "/job-listings");
  const applications = await api<{ items: { id: number }[] }>(page, "/jobseeker/applications");
  await audit(page, [
    "/jobseeker/browse", `/jobseeker/browse/${listings.items[0].id}`, "/jobseeker/applications",
    `/jobseeker/applications/${applications.items[0].id}`, "/jobseeker/career-profile", "/jobseeker/career-profile/preview", "/jobseeker/interviews",
    "/jobseeker/messages", "/jobseeker/resumes", "/jobseeker/saved-searches", "/dashboard/notifications", "/dashboard/people",
  ]);
});

test("resume windows meet WCAG A and AA", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, "seeker@jobboard.com", "/jobseeker/browse");
  const found: Record<string, Violation[]> = {};
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/jobseeker/career-profile");
    for (const button of ["Change profile picture", "Edit personal details", "Edit about me", "+ Add work experience", "+ Add education", "Edit skills",
      "Edit languages", "Edit test scores", "Edit desired job", "+ Add an entry"]) {
      await openForm(page, button);
      await record(page, `${button} ${colorScheme}`, found, "dialog[open]");
      // In Firefox, Escape first closes the suggestions of a field.
      await page.getByRole("button", { name: "Close window" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  }
  expect(found).toEqual({});
});

test("employer pages meet WCAG A and AA", async ({ page }) => {
  test.setTimeout(360_000);
  await signIn(page, "employer@jobboard.com", "/employer/jobs");
  const { items: jobs } = await api<{ items: { id: number; applicationsCount: number }[] }>(page, "/employer/job-listings?perPage=50");
  const job = jobs.find((listing) => listing.applicationsCount > 0)!.id;
  const { items } = await api<{ items: { id: number }[] }>(page, `/employer/job-listings/${job}/applications`);
  const application = items[0].id;
  await audit(page, [
    "/employer/jobs", "/employer/jobs/new", "/employer/jobs/import", "/employer/jobs/templates", "/employer/jobs/hiring-report",
    `/employer/jobs/${job}/applicants`, `/employer/jobs/${job}/edit`, `/employer/jobs/${job}/hiring-report`, `/employer/jobs/${job}/preview`,
    `/employer/applications/${application}`, "/employer/messages",
    "/employer/analytics", "/employer/company-profile", "/employer/interviews", "/employer/moderation-appeals", "/employer/team", "/employer/workday",
  ]);
});

test("administration pages meet WCAG A and AA", async ({ page, browser, baseURL }) => {
  test.setTimeout(240_000);
  const reporter = await browser.newPage({ baseURL });
  try {
    await signIn(reporter, "hiring-target-2@jobboard.test", "/jobseeker/browse");
    await reporter.getByRole("link", { name: "View role" }).last().click();
    await reporter.getByText("Report this listing", { exact: true }).click();
    await reporter.getByLabel("Report reason").selectOption("suspected_scam");
    await reporter.getByLabel("Describe the issue").fill("This report lets the accessibility check open a review page.");
    await reporter.getByRole("button", { name: "Send report" }).click();
    await expect(reporter.getByRole("status").filter({ hasText: "Your report was submitted for review." })).toBeVisible();
  } finally {
    await reporter.close();
  }
  await signIn(page, "admin@jobboard.com", "/admin/dashboard");
  const reports = await api<{ items: { id: number }[] }>(page, "/admin/job-listing-reports");
  await audit(page, [
    "/admin/dashboard", "/admin/activity", "/admin/audit-log", "/admin/listing-reports", `/admin/listing-reports/${reports.items[0].id}`,
    "/admin/moderation-appeals", "/admin/moderation-triage", "/admin/operations", "/admin/operations/resume-retention",
  ]);
});
