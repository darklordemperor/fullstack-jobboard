import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string, dashboard: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(dashboard);
}

test("the applicant pipeline preserves search across views and supports keyboard moves on mobile", async ({ page, browser }) => {
  const name = "Pipeline Review Candidate";
  const context = await browser.newContext();
  let listingId: number;
  try {
    const applicant = await context.newPage();
    await signIn(applicant, "pipeline-review@jobboard.test", "/jobseeker/browse");
    await applicant.goto("/jobseeker/applications");
    const details = applicant.waitForResponse((response) => /\/api\/v1\/job-applications\/\d+$/.test(new URL(response.url()).pathname));
    await applicant.getByRole("link", { name: "View application", exact: true }).first().click();
    await expect(applicant).toHaveURL(/\/jobseeker\/applications\/\d+(\?|$)/);
    const { data } = await (await details).json();
    listingId = data.application.jobListing.id;
  } finally {
    await context.close();
  }

  await signIn(page, "employer@jobboard.com", "/employer/jobs");
  await page.goto(`/employer/jobs/${listingId}/applicants`);
  const search = page.getByRole("searchbox", { name: "Search applicants by name, email, or cover letter" });
  // The delayed search reloads the board, which would clear a stage chosen before it.
  const searched = page.waitForResponse((response) => response.url().includes("/applications?search=Pipeline"));
  await search.fill(name);
  await searched;
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  // The page must fit the screen while the columns load, too.
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  const columns = /\/api\/v1\/employer\/job-listings\/\d+\/applications\?/;
  await page.route(columns, async (route) => { await held; await route.continue(); });
  await page.getByRole("button", { name: "Pipeline view" }).click();
  const board = page.getByRole("region", { name: "Hiring pipeline" });
  await expect(board.getByText("Loading applicants…").first()).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  release();
  const submitted = board.getByRole("region", { name: "Submitted", exact: true });
  const reviewing = board.getByRole("region", { name: "Reviewing", exact: true });
  await expect(submitted.getByRole("link", { name, exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await submitted.getByRole("combobox", { name: `Move ${name} to stage` }).selectOption("reviewing");
  const move = submitted.getByRole("button", { name: "Move", exact: true });
  await move.focus();
  await page.keyboard.press("Enter");
  await expect(reviewing.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(submitted.getByRole("link", { name, exact: true })).toHaveCount(0);
  await expect(reviewing.getByRole("heading")).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: `${name} moved to Reviewing.` })).toBeVisible();

  await page.getByRole("button", { name: "Table view" }).click();
  await expect(search).toHaveValue(name);
  await expect(page.getByRole("button", { name: "Table view" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("article").filter({ hasText: name }).getByText("Reviewing", { exact: true })).toBeVisible();
});
