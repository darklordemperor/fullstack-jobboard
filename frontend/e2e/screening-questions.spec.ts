import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string, dashboard: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(dashboard);
}

test("a changed screening question must be reviewed before applying and the submitted answers remain visible", async ({ page: employer, browser }) => {
  test.setTimeout(120_000);
  const title = `Role with screening questions ${Date.now()}`;
  const prompt = "Describe an application you have built.";
  const updatedPrompt = "Describe an API you have built.";
  const optionalPrompt = "Which topics would you like to learn?";
  const letter = "I have experience designing and operating accessible software for modern teams.";

  await signIn(employer, "employer@jobboard.com", "/employer/jobs");
  await employer.goto("/employer/jobs/new");
  await employer.getByLabel("Job title").fill(title);
  await employer.getByLabel("Location").fill("Bangkok");
  await employer.getByLabel("Category").fill("Engineering");
  await employer.getByLabel("Description").fill("Build accessible and reliable products in our multidisciplinary engineering team.");
  await employer.getByRole("button", { name: "Add screening question" }).click();
  await employer.getByLabel("Question 1", { exact: true }).fill(prompt);
  await employer.getByRole("checkbox", { name: "Required", exact: true }).check();
  await employer.getByRole("button", { name: "Add screening question" }).click();
  await employer.getByLabel("Question 2", { exact: true }).fill(optionalPrompt);
  await employer.getByRole("button", { name: "Save draft" }).click();
  await expect(employer).toHaveURL("/employer/jobs");
  const row = employer.getByRole("row").filter({ hasText: title });
  const editPath = await row.getByRole("link", { name: "Edit", exact: true }).getAttribute("href");
  const id = editPath?.split("/").at(-2);
  expect(id).toMatch(/^\d+$/);
  await row.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(row.getByText("Published", { exact: true })).toBeVisible();

  const context = await browser.newContext();
  try {
    const candidate = await context.newPage();
    await signIn(candidate, "career-profile@jobboard.test", "/jobseeker/browse");
    await candidate.goto(`/jobseeker/browse/${id}`);
    await candidate.getByLabel("Cover letter", { exact: true }).fill(letter);
    await candidate.getByRole("button", { name: "Review application" }).click();
    await expect(candidate.getByText("Answer all required screening questions before submitting.")).toBeVisible();
    await candidate.getByLabel(`${prompt} (required)`).fill("I built a job search app.");
    await candidate.getByRole("button", { name: "Review application" }).click();
    await expect(candidate.getByRole("region", { name: "Review your application" })).toContainText(prompt);

    await employer.goto(editPath!);
    await employer.getByLabel("Question 1", { exact: true }).fill(updatedPrompt);
    await employer.getByRole("button", { name: "Save changes" }).click();
    await expect(employer).toHaveURL("/employer/jobs");

    await candidate.getByRole("button", { name: "Submit application" }).click();
    await candidate.getByRole("button", { name: "Refresh screening questions" }).click();
    await expect(candidate.getByLabel("Cover letter", { exact: true })).toHaveValue(letter);
    await candidate.getByLabel(`${updatedPrompt} (required)`).fill("I built a job search API.");
    await candidate.getByRole("button", { name: "Review application" }).click();
    const review = candidate.getByRole("region", { name: "Review your application" });
    await expect(review).toContainText("I built a job search API.");
    await expect(review).toContainText("Skipped");
    const submitted = candidate.waitForResponse((response) => response.status() === 201 && /\/job-listings\/\d+\/applications$/.test(new URL(response.url()).pathname));
    await review.getByRole("button", { name: "Submit application" }).click();
    const { data } = await (await submitted).json();
    await employer.goto(`/employer/applications/${data.id}`);
    const answers = employer.getByRole("region", { name: "Screening answers" });
    await expect(answers).toContainText(updatedPrompt);
    await expect(answers).toContainText("I built a job search API.");
    await expect(answers).not.toContainText(prompt);
  } finally {
    await context.close();
  }
});
