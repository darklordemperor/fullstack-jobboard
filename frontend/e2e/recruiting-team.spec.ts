import { expect, test, type Page } from "@playwright/test";

async function signInAsEmployer(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/employer/jobs");
}

test("an invited recruiter can open a shared workspace and create an audited draft", async ({ page, browser }) => {
  const recruiterEmail = "recruiter-team@jobboard.test";
  const title = `Recruiting team draft ${Date.now()}`;
  await signInAsEmployer(page, "employer@jobboard.com");
  await page.goto("/employer/team");
  const invite = page.getByRole("region", { name: "Invite to my workspace" });
  await invite.getByLabel("Recruiter email").fill(recruiterEmail);
  await invite.getByLabel("Manage applications").uncheck();
  await invite.getByRole("button", { name: "Invite recruiter" }).click();
  await expect(page.getByText("Invitation created.", { exact: false })).toBeVisible();

  const recruiter = await browser.newPage();
  try {
    await signInAsEmployer(recruiter, recruiterEmail);
    await recruiter.goto("/employer/team");
    await recruiter.getByRole("button", { name: "Accept invitation" }).click();
    await recruiter.getByRole("button", { name: /^Open .+ workspace$/ }).filter({ hasNotText: "Open my workspace" }).click();
    await expect(recruiter).toHaveURL("/employer/jobs");
    await recruiter.goto("/employer/jobs/new");
    await recruiter.getByLabel("Job title").fill(title);
    await recruiter.getByLabel("Location").fill("Bangkok");
    await recruiter.getByLabel("Category").fill("Engineering");
    await recruiter.getByLabel("Description").fill("Help build and maintain our application platform in collaboration with the product team.");
    await recruiter.getByRole("button", { name: "Save draft" }).click();
    await expect(recruiter).toHaveURL("/employer/jobs");
    const row = recruiter.getByRole("row").filter({ hasText: title });
    await expect(row).toBeVisible();
    await expect(row.getByRole("link", { name: /Applicants/ })).toHaveCount(0);

    await recruiter.getByRole("button", { name: /^Notifications/ }).click();
    await recruiter.getByRole("link", { name: "View in my workspace" }).click();
    await expect(recruiter.getByRole("heading", { name: "Recruiter personal role" })).toBeVisible();
    await expect(recruiter.getByText(/^Workspace ·/)).toHaveCount(0);
  } finally {
    await recruiter.context().close();
  }

  await page.reload();
  await expect(page.getByText(/Recruiting Test Member · Created a listing/)).toBeVisible();
  await page.goto("/employer/jobs");
  await expect(page.getByRole("row").filter({ hasText: title })).toBeVisible();
});
