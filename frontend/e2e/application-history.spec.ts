import { expect, test, type Page } from "@playwright/test";

async function signInAsCandidate(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("seeker@jobboard.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/jobseeker\/browse$/);
}

test("editing whitespace leaves the current application results visible", async ({ page }) => {
  await signInAsCandidate(page);
  await page.goto("/jobseeker/applications");
  const search = page.getByRole("searchbox", { name: "Search application history" });
  const empty = page.getByRole("heading", { name: "No applications found" });
  const term = "no-applications-match-this-search";

  const searched = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === "/api/v1/jobseeker/applications" && url.searchParams.get("search") === term;
  });
  await search.fill(term);
  expect((await searched).ok()).toBe(true);
  await expect(empty).toBeVisible();
  await search.fill(`${term} `);
  await expect(empty).toBeVisible();
});

test("candidate can retry a load and return from job details with the same filters", async ({ page }) => {
  await signInAsCandidate(page);
  await page.getByRole("link", { name: "View role" }).nth(2).click();
  await expect(page).toHaveURL(/\/jobseeker\/browse\/\d+$/);
  const detailUrl = new URL(page.url());
  const title = await page.getByRole("heading", { level: 1 }).innerText();
  await page.getByLabel("Cover letter").fill("I would like to discuss this role and share the experience I have gained working with cross-functional product teams.");
  await page.getByRole("button", { name: "Review application" }).click();
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByRole("status")).toContainText("Application submitted");

  let loadUnavailable = true;
  await page.route((url) => url.pathname === "/api/v1/jobseeker/applications", async (route) => {
    if (loadUnavailable) {
      await route.fulfill({ status: 503, json: { message: "Temporarily unavailable" } });
      return;
    }
    await route.continue();
  });

  const query = new URLSearchParams({ search: title, status: "submitted" });
  await page.goto(`/jobseeker/applications?${query}`);
  const search = page.getByRole("searchbox", { name: "Search application history" });
  const status = page.getByRole("combobox", { name: "Filter application history by status" });
  const error = page.getByRole("alert").filter({ hasText: "Your application history could not be loaded." });
  await expect(error).toBeVisible();
  loadUnavailable = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(error).toHaveCount(0);
  await expect(search).toHaveValue(title);
  await expect(status).toHaveValue("submitted");

  const jobLink = page.getByRole("link", { name: title, exact: true });
  await jobLink.click();
  await expect(page).toHaveURL((url) => url.pathname === detailUrl.pathname);
  await page.getByRole("link", { name: "Back to my applications" }).click();
  await expect(jobLink).toBeVisible();
  await expect(search).toHaveValue(title);
  await expect(status).toHaveValue("submitted");

  await jobLink.click();
  await expect(page).toHaveURL((url) => url.pathname === detailUrl.pathname);
  await page.goBack();
  await expect(jobLink).toBeVisible();
  await expect(search).toHaveValue(title);
  await expect(status).toHaveValue("submitted");

  await status.selectOption("hired");
  await expect(page).toHaveURL((url) => url.searchParams.get("status") === "hired");
  await expect(page.getByRole("heading", { name: "No applications found" })).toBeVisible();
  await status.selectOption("submitted");
  await expect(jobLink).toBeVisible();

  const matchingApplication = page.getByRole("article").filter({ has: jobLink });
  await matchingApplication.getByRole("link", { name: "View application" }).click();
  await expect(page.getByRole("region", { name: "Application timeline" })).toBeVisible();
  await page.getByRole("link", { name: "Back to my applications" }).click();
  await expect(jobLink).toBeVisible();
  await expect(search).toHaveValue(title);
  await expect(status).toHaveValue("submitted");

  await page.goto(`/jobseeker/applications?${query}&page=99`);
  await expect(page).toHaveURL((url) => url.searchParams.get("page") === null);
  await expect(jobLink).toBeVisible();
});
