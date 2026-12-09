import { expect, test } from "@playwright/test";

test("a jobseeker shares only the reviewed career profile fields and reopens their submitted snapshot", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("career-profile@jobboard.test");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/jobseeker/browse");
  const profileLink = page.getByRole("link", { name: "Career profile", exact: true });
  await profileLink.click();
  await page.getByLabel("Skills", { exact: true }).fill("TypeScript\nService design");
  await page.getByLabel("Experience summary").fill("This experience stays private.");
  await page.getByLabel("Portfolio link").fill("https://example.com/portfolio");
  await page.getByRole("button", { name: "Save career profile" }).click();
  await expect(page.getByText("Career profile saved.")).toBeVisible();

  await page.getByRole("link", { name: "Browse jobs" }).click();
  await page.getByRole("link", { name: "View role" }).first().click();
  await expect(page).toHaveURL(/\/jobseeker\/browse\/\d+$/);
  const jobUrl = page.url();
  await page.getByLabel("Cover letter", { exact: true }).fill("I would like to bring my web development and service design experience to this position.");
  const shareSkills = page.getByRole("checkbox", { name: "Share skills" });
  await expect(shareSkills).not.toBeChecked();
  await shareSkills.check();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
  await page.goto(jobUrl);
  await expect(shareSkills).toBeChecked();

  await page.getByRole("button", { name: "Review application" }).click();
  const review = page.getByRole("region", { name: "Review your application" });
  await expect(review).toContainText("TypeScript, Service design");
  await expect(review).not.toContainText("This experience stays private.");
  await expect(review).not.toContainText("example.com/portfolio");

  const submitted = page.waitForResponse((response) => response.request().method() === "POST" && /\/job-listings\/\d+\/applications$/.test(new URL(response.url()).pathname));
  await review.getByRole("button", { name: "Submit application" }).click();
  const response = await submitted;
  expect(response.status()).toBe(201);
  const { data } = await response.json();
  await page.goto(`/jobseeker/applications/${data.id}`);
  await expect(page.getByRole("region", { name: "Shared career information" })).toContainText("TypeScript, Service design");
  await expect(page.getByText("This experience stays private.")).toHaveCount(0);
});
