import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string, dashboard: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(dashboard);
}

test("an employer adds a private note and the candidate’s application view does not display it", async ({ page, browser }) => {
  const note = "Discuss the candidate’s platform experience at the next recruiting meeting.";
  await signIn(page, "interview-outcome@jobboard.test", "/jobseeker/browse");
  await page.goto("/jobseeker/applications");
  await page.getByRole("link", { name: "View application", exact: true }).first().click();
  await expect(page).toHaveURL(/\/jobseeker\/applications\/\d+(\?|$)/);
  const applicationId = new URL(page.url()).pathname.split("/").at(-1);

  const context = await browser.newContext();
  try {
    const employer = await context.newPage();
    await signIn(employer, "employer@jobboard.com", "/employer/jobs");
    await employer.goto(`/employer/applications/${applicationId}`);
    const notes = employer.getByRole("region", { name: "Recruiter notes" });
    await notes.getByLabel("New note").fill(note);
    await notes.getByRole("button", { name: "Add note", exact: true }).click();
    await expect(notes).toContainText(note);
    await expect(notes).toContainText("Employer User");
    await expect(notes.locator("time[datetime]")).toHaveCount(1);
    await employer.reload();
    await expect(notes).toContainText(note);
  } finally {
    await context.close();
  }

  await page.reload();
  await expect(page.getByRole("region", { name: "Recruiter notes" })).toHaveCount(0);
  await expect(page.getByText(note, { exact: true })).toHaveCount(0);
});
