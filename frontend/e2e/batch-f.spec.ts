import { expect, test } from "@playwright/test";

test("candidate saves a weekly goal and controls future recruiting consent", async ({
  page,
  browserName,
}) => {
  test.setTimeout(120000);
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
  await page.getByLabel("Email", { exact: true }).fill("calendar-" + browserName + "@jobboard.test");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/jobseeker/browse", { timeout: 30000 });
  await page.goto("/jobseeker/applications");
  await page.getByText("Weekly application goals", { exact: true }).click();
  await page.getByLabel("Applications per week").fill("8");
  await page.getByText("Save goal", { exact: true }).click();
  await expect(page.getByRole("progressbar", { name: "Application goal" })).toHaveAttribute("max", "8");
  await page.reload();
  await page.getByText("Weekly application goals", { exact: true }).click();
  await expect(page.getByLabel("Applications per week")).toHaveValue("8");
  await page.locator('a[href^="/jobseeker/applications/"]').first().click();
  await page.getByText("Future opportunities", { exact: true }).click();
  await page.getByText("Join talent pool", { exact: true }).click();
  await page.getByText("Withdraw consent", { exact: true }).click();
  await expect(page.getByText("Join talent pool", { exact: true })).toBeVisible();
});
