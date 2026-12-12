import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, email: string, path: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(path, { timeout: 45000 });
}
test("a candidate restores a suggestion, records a visit and keeps private bookmark notes", async ({
  page,
}) => {
  test.setTimeout(180000);
  await login(page, "saved-search@jobboard.test", "/jobseeker/browse");
  const box = page.locator("details").filter({ hasText: "Recommended for you" });
  await box.locator("summary").click();
  const link = box.getByRole("link").first();
  const url = await link.getAttribute("href");
  await box.getByText("Not interested").first().click();
  await box.getByText("Undo dismissal").click();
  await expect(box.locator('a[href="' + url + '"]')).toHaveCount(1);
  const item = box.locator("li").filter({ has: page.locator('a[href="' + url + '"]') });
  if (await item.getByText("Save job").count()) await item.getByText("Save job").click();
  await expect(item.getByText("Remove bookmark")).toBeVisible();
  const recorded = page.waitForResponse(
    (r) => r.url().includes("/jobseeker/recent/") && r.request().method() === "PUT",
  );
  await item.getByRole("link").click();
  expect((await recorded).ok()).toBeTruthy();
  await page.goto("/jobseeker/browse");
  await page.getByText("Recently viewed", { exact: true }).click();
  await expect(page.locator('details[open] a[href="' + url + '"]')).toHaveCount(1);
  await page.getByText("Private bookmark notes", { exact: true }).click();
  const note = page.locator("details textarea").first();
  await note.fill("Check interview flexibility");
  await page.getByText("Save note", { exact: true }).first().click();
  await expect(page.getByText("Note saved")).toBeVisible();
  await page.getByText("Delete note", { exact: true }).first().click();
  await expect(note).toHaveValue("", { timeout: 30000 });
  await page.reload();
  await page.getByText("Private bookmark notes", { exact: true }).click();
  await expect(note).toHaveValue("");
  await page
    .getByText(/My calendar/)
    .first()
    .click();
  await page.getByRole("button", { name: "Monthly", exact: true }).click();
  await expect(page.locator('input[type="month"]')).toBeVisible();
});
test("workspace analytics compare cohorts and download a spreadsheet", async ({ page }) => {
  test.setTimeout(120000);
  await login(page, "employer@jobboard.com", "/employer/jobs");
  await page.getByRole("link", { name: "Recruitment analytics" }).click();
  await page.getByRole("button", { name: "By recruiter" }).click();
  await page.getByRole("button", { name: "Previous period", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /CSV/ }).click();
  expect((await download).suggestedFilename()).toMatch(/^recruitment-.*\.csv$/);
});
test("invalid salaries block saving and quiet hours persist", async ({ page }) => {
  test.setTimeout(120000);
  await login(page, "saved-search@jobboard.test", "/jobseeker/browse");
  await page.goto("/jobseeker/browse?salaryFloor=10000&salaryCap=10");
  await expect(page.getByText("Minimum salary cannot exceed the salary ceiling.")).toBeVisible();
  await expect(page.getByText("Save this search", { exact: true })).toHaveCount(0);
  await page.goto("/dashboard/notifications");
  const quiet = page.getByRole("group", { name: /Quiet hours/ });
  await quiet.locator('input[type="time"]').first().fill("22:00");
  await quiet.locator('input[type="time"]').last().fill("07:00");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Notification preferences saved.")).toBeVisible();
  await page.reload();
  await expect(quiet.locator('input[type="time"]').first()).toHaveValue("22:00");
  await quiet.getByText("Disable quiet hours").click();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Notification preferences saved.")).toBeVisible();
});
