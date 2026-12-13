import { expect as baseExpect, test } from "@playwright/test";

const expect = baseExpect.configure({ timeout: 25_000 });

test.use({ trace: "off", screenshot: "off", video: "off" });

test("the staged candidate can sign in, browse jobs and open application history", async ({ page }) => {
  test.setTimeout(90_000);
  test.skip(process.env.PLAYWRIGHT_STAGING_RELEASE !== "1", "Runs against a configured staging deployment.");
  const email = process.env.STAGING_CANDIDATE_EMAIL;
  const password = process.env.STAGING_CANDIDATE_PASSWORD;
  if (!email || !password) throw new Error("Staging candidate credentials are required.");

  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/jobseeker/browse");
  await expect(page.getByRole("searchbox", { name: "Search", exact: true })).toBeVisible();
  await page.goto("/jobseeker/applications");
  await expect(page).toHaveURL("/jobseeker/applications");
  await expect(page.getByRole("heading", { name: "My applications", exact: true })).toBeVisible();
});
