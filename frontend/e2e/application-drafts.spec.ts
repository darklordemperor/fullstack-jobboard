import { expect, test } from "@playwright/test";

test("a candidate resumes a private draft and reviews its saved PDF before submitting", async ({ page }) => {
  const coverLetter = "My experience building reliable services and supporting teams makes me a good fit for this role.";

  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("hiring-target-2@jobboard.test");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/jobseeker/browse");
  await page.getByRole("link", { name: "View role" }).first().click();
  await expect(page).toHaveURL(/\/jobseeker\/browse\/\d+$/);
  const jobUrl = page.url();
  await page.getByLabel("Cover letter", { exact: true }).fill(coverLetter);
  await page.getByLabel("Resume PDF").setInputFiles({
    name: "platform-resume.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<</Type /Catalog>>\nendobj\n%%EOF\n"),
  });
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Draft saved." })).toBeVisible();

  await page.goto("/jobseeker/browse");
  await page.goto(jobUrl);
  await expect(page.getByLabel("Cover letter", { exact: true })).toHaveValue(coverLetter);
  await expect(page.getByText("Saved resume · platform-resume.pdf")).toBeVisible();
  await page.getByRole("button", { name: "Review application" }).click();
  const review = page.getByRole("region", { name: "Review your application" });
  await expect(review).toContainText(coverLetter);
  await expect(review).toContainText("platform-resume.pdf");
  await expect(review.getByRole("heading")).toBeFocused();
  await review.getByRole("button", { name: "Edit application" }).click();
  await expect(page.getByLabel("Cover letter", { exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Review application" }).click();
  await review.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByRole("link", { name: "Download submitted resume" })).toBeVisible();
});

test("autosave protects the newest draft when the application is open in two tabs", async ({ page, context }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("hiring-target-2@jobboard.test");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/jobseeker/browse");
  await page.getByRole("link", { name: "View role" }).last().click();
  const letter = page.getByLabel("Cover letter", { exact: true });
  await expect(letter).toBeEditable();

  const secondTab = await context.newPage();
  await secondTab.goto(page.url());
  const otherLetter = secondTab.getByLabel("Cover letter", { exact: true });
  await expect(otherLetter).toBeEditable();

  const latestEdit = "This draft is saved automatically from the first tab.";
  await letter.fill(latestEdit);
  await expect(page.getByRole("status", { name: "" }).filter({ hasText: "Draft saved." })).toBeVisible();
  const staleEdit = "This second tab still has the earlier revision.";
  await otherLetter.fill(staleEdit);
  await expect(secondTab.getByRole("alert").filter({ hasText: "This draft changed in another tab." })).toBeVisible();
  await expect(otherLetter).toHaveValue(staleEdit);
  await secondTab.getByRole("button", { name: "Load latest draft and replace local edits" }).click();
  await expect(otherLetter).toHaveValue(latestEdit);
  await secondTab.close();
});
