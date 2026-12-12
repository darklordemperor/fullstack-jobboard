import { expect, test } from "@playwright/test";

test("an employer can publish and extend a deadline shown on the public listing", async ({ page }) => {
  const title = `Application deadline role ${Date.now()}`;
  const deadline = new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10);
  const extension = new Date(Date.now() + 9 * 86_400_000).toISOString().slice(0, 10);

  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("employer@jobboard.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/employer/jobs");
  await page.goto("/employer/jobs/new");
  await page.getByLabel("Job title").fill(title);
  await page.getByRole("combobox", {name:"Work mode", exact:true}).selectOption("remote");
  await page.getByLabel("Location").fill("Bangkok");
  await page.getByLabel("Category").fill("Engineering");
  await page.getByLabel("Description").fill("Build products and improve hiring analytics across the engineering team.");
  await page.getByLabel("Application deadline", { exact: true }).fill(deadline);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL("/employer/jobs");

  const listing = page.getByRole("row").filter({ hasText: title });
  const id = (await listing.getByRole("link", { name: "Edit", exact: true }).getAttribute("href"))?.split("/").at(-2);
  expect(id).toMatch(/^\d+$/);
  await listing.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(listing.getByText("Published", { exact: true })).toBeVisible();
  await page.goto(`/jobs/${id}`);
  await expect(page.getByText("Application deadline", { exact: true })).toBeVisible();
  const posting = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent() ?? "{}");
  expect(posting).toMatchObject({ "@type": "JobPosting", title, employmentType: "FULL_TIME", jobLocationType: "TELECOMMUTE" });
  await expect(page.locator(`time[datetime="${deadline}"]`)).toBeVisible();

  await page.goto(`/employer/jobs/${id}/edit`);
  await expect(page.getByLabel("Application deadline", { exact: true })).toHaveValue(deadline);
  await expect(page.getByRole("combobox", {name:"Work mode", exact:true})).toHaveValue("remote");
  await page.getByLabel("Application deadline", { exact: true }).fill(extension);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL("/employer/jobs");
  await page.goto(`/jobs/${id}`);
  await expect(page.locator(`time[datetime="${extension}"]`)).toBeVisible();
});
