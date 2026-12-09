import { expect, test } from "@playwright/test";

test("an employer previews a private draft and duplicates an editable copy", async ({ page }) => {
  const title = `Previewable platform role ${Date.now()}`;
  const description = "Build and maintain resilient hiring services with the platform engineering team.";

  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("employer@jobboard.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/employer/jobs");
  await page.goto("/employer/jobs/new");
  await page.getByLabel("Job title").fill(title);
  await page.getByLabel("Location").fill("Bangkok");
  await page.getByLabel("Category").fill("Platform");
  await page.getByLabel("Description").fill(description);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL("/employer/jobs");

  const draft = page.getByRole("row").filter({ hasText: title });
  const preview = draft.getByRole("link", { name: "Preview", exact: true });
  const sourceId = (await preview.getAttribute("href"))?.split("/").at(-2);
  expect(sourceId).toMatch(/^\d+$/);
  await preview.click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("Candidate preview")).toBeVisible();
  await expect(page.getByText(description, { exact: true })).toBeVisible();
  await expect(page.getByText("On publication")).toBeVisible();
  await expect(page.getByRole("button", { name: "Apply now" })).toBeDisabled();
  expect((await page.request.get(`/jobs/${sourceId}`)).status()).toBe(404);

  await page.getByRole("button", { name: "Duplicate as draft" }).click();
  await expect(page).toHaveURL(/\/employer\/jobs\/\d+\/edit$/);
  const duplicateId = new URL(page.url()).pathname.split("/").at(-2);
  expect(duplicateId).not.toBe(sourceId);
  await expect(page.getByLabel("Job title")).toHaveValue(title);
  await expect(page.getByLabel("Description")).toHaveValue(description);
  expect((await page.request.get(`/jobs/${duplicateId}`)).status()).toBe(404);

  await page.getByLabel("Job title").fill(`${title} copy`);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL("/employer/jobs");
  await expect(page.getByRole("row").filter({ hasText: `${title} copy` }).getByText("Draft", { exact: true })).toBeVisible();
});
