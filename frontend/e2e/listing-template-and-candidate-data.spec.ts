import { expect as playwrightExpect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const expect = playwrightExpect.configure({ timeout: 30_000 });

async function signIn(page: Page, email: string, destination: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(destination);
}

test("a recruiting template produces an editable draft and the candidate can export an attributed application", async ({ page, browser, baseURL }) => {
  test.setTimeout(180_000);
  await signIn(page, "employer@jobboard.com", "/employer/jobs");
  const preview = page.getByRole("link", { name: "Preview", exact: true }).first();
  await preview.click();
  await expect(page).toHaveURL(/\/employer\/jobs\/\d+\/preview$/);
  await expect(page.getByLabel("Template name")).toBeVisible();
  const originalTitle = await page.getByRole("heading", { level: 1 }).innerText();
  const templateName = `Recruiting template ${Date.now()}`;
  await page.getByLabel("Template name").fill(templateName);
  await page.getByRole("button", { name: "Save or replace template" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Job listing template saved." })).toBeVisible();

  await page.goto("/employer/jobs/new");
  await page.getByLabel("Job listing template").selectOption({ label: templateName });
  await page.getByRole("button", { name: "Replace form with template" }).click();
  await expect(page.getByLabel("Job title")).toHaveValue(originalTitle);
  await expect(page.getByLabel("Application deadline", { exact: true })).toHaveValue("");
  const title = `Campaign fixture ${Date.now()}`;
  await page.getByLabel("Job title").fill(title);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL("/employer/jobs");

  const listing = page.getByRole("row").filter({ hasText: title });
  const id = (await listing.getByRole("link", { name: "Edit", exact: true }).getAttribute("href"))?.split("/").at(-2);
  expect(id).toMatch(/^\d+$/);
  await listing.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(listing.getByText("Published", { exact: true })).toBeVisible();

  const candidate = await browser.newPage({ baseURL });
  try {
    await signIn(candidate, "seeker@jobboard.com", "/jobseeker/browse");
    const openEvent = candidate.waitForResponse((response) => response.url().endsWith("/campaign-events") && response.ok(), { timeout: 30_000 });
    await candidate.goto(`/jobs/${id}?campaign=university-fair`);
    await openEvent;
    const startedEvent = candidate.waitForResponse((response) => response.url().endsWith("/campaign-events") && response.ok(), { timeout: 30_000 });
    await candidate.getByRole("link", { name: "Apply now", exact: true }).click();
    await expect(candidate).toHaveURL((url) => url.searchParams.get("campaign") === "university-fair");
    await startedEvent;
    await candidate.getByLabel("Cover letter", { exact: true }).fill("I would like to share my experience building reliable software and collaborating with recruiting teams.");
    await candidate.getByRole("button", { name: "Review application" }).click();
    await candidate.getByRole("button", { name: "Submit application" }).click();
    await expect(candidate.getByRole("status").filter({ hasText: "Application submitted" })).toBeVisible();

    await candidate.getByRole("button", { name: "Account settings" }).click();
    const data = candidate.waitForEvent("download");
    await candidate.getByRole("link", { name: "Download my profile and application history" }).click();
    const download = await data;
    expect(download.suggestedFilename()).toBe("jobboard-candidate-data.json");
    const exported = JSON.parse(await readFile(await download.path(), "utf8"));
    expect(exported.profile.email).toBe("seeker@jobboard.com");
    expect(exported.applications).toEqual(expect.arrayContaining([expect.objectContaining({ jobTitle: title })]));
  } finally {
    await candidate.close();
  }

  await page.goto(`/employer/jobs/${id}/hiring-report`);
  const sources = page.getByRole("region", { name: "Application sources" });
  await expect(sources.getByText("university-fair", { exact: true })).toBeVisible();
  await expect(sources.getByText("1", { exact: true })).toBeVisible();
  const campaign = page.getByRole("region", { name: "Campaign activity" }).getByRole("row", { name: /university-fair/ });
  await expect(campaign.getByRole("cell")).toHaveText(["1", "1", "1"]);

  await page.goto("/employer/jobs/templates");
  await page.getByRole("button", { name: `Preview ${templateName}` }).click();
  const template = page.getByRole("region", { name: "Template preview" });
  await expect(template.getByRole("heading")).toHaveText(originalTitle);
  await template.getByLabel("Template name").fill(`${templateName} renamed`);
  await template.getByRole("button", { name: "Rename template" }).click();
  await expect(page.getByRole("button", { name: `Preview ${templateName} renamed` })).toBeVisible();
  await template.getByRole("button", { name: "Delete template" }).click();
  await page.getByRole("dialog", { name: "Delete this template?" }).getByRole("button", { name: "Delete template" }).click();
  await expect(page.getByRole("button", { name: `Preview ${templateName} renamed` })).toHaveCount(0);
});
