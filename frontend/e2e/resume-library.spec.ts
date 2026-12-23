import { expect, test } from "@playwright/test";

test("a candidate applies with a library PDF and can still download the submitted copy after removal", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("hiring-target-1@jobboard.test");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/jobseeker/browse");
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("link", { name: "Resume library" }).click();
  await expect(page.getByRole("heading", { name: "Resume library" })).toBeVisible();
  await page.getByLabel("Resume PDF").setInputFiles({
    name: "library-resume.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<</Type /Catalog>>\nendobj\n%%EOF\n"),
  });
  await page.getByRole("button", { name: "Save to library" }).click();
  const resume = page.getByRole("listitem").filter({ hasText: "library-resume.pdf" });
  await expect(resume).toBeVisible();

  await page.getByRole("link", { name: "Browse jobs", exact: true }).click();
  await page.getByRole("link", { name: "View role" }).first().click();
  await expect(page).toHaveURL(/\/jobseeker\/browse\/\d+$/);
  const jobUrl = page.url();
  await page.getByLabel("Cover letter").fill("I have experience supporting distributed teams and delivering reliable services for users.");
  await page.getByLabel("Choose a saved resume").selectOption({ label: "library-resume.pdf" });
  await page.getByRole("button", { name: "Review application" }).click();
  const review = page.getByRole("region", { name: "Review your application" });
  await expect(review).toContainText("library-resume.pdf");
  await review.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByRole("link", { name: "Download submitted resume" })).toBeVisible();

  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("link", { name: "Resume library" }).click();
  await resume.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("dialog", { name: "Remove saved resume?" }).getByRole("button", { name: "Remove resume" }).click();
  await expect(resume).toHaveCount(0);

  await page.goto(jobUrl);
  const submitted = page.getByRole("link", { name: "Download submitted resume" });
  await expect(submitted).toBeVisible();
  const completed = page.waitForEvent("download");
  await submitted.click();
  const download = await completed;
  expect(await download.failure()).toBeNull();
  expect(download.suggestedFilename()).toBe("library-resume.pdf");
});
