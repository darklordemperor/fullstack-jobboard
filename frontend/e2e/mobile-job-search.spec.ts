import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

test("mobile public filters can be opened by keyboard and applied filters stay visible", async ({ page }) => {
  await page.goto("/jobs");
  await expect(page.getByRole("link", { name: "View role" }).first()).toBeVisible();
  const filters = page.getByRole("form", { name: "Job search filters" });
  await expect(filters).toBeHidden();

  await page.locator("summary").filter({ hasText: "Show filters" }).focus();
  await page.keyboard.press("Enter");
  await expect(filters).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(filters.getByRole("searchbox")).toBeFocused();
  await filters.getByLabel("Sort by").selectOption("salary_desc");
  await filters.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/sort=salary_desc/);
  await expect(filters).toBeHidden();
  await expect(page.getByRole("list", { name: "Active job filters" })).toContainText("Highest salary first");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("a mobile jobseeker can collapse search and use Tab and Escape in the application form and dialog", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("hiring-target-1@jobboard.test");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/jobseeker/browse");

  const search = page.getByRole("searchbox", { name: "Search", exact: true });
  const selected = page.getByRole("list", { name: "Active job filters" });
  await expect(search).toBeHidden();
  await page.getByText("Show filters", { exact: true }).click();
  await search.fill("Platform");
  await page.getByText("Hide filters", { exact: true }).click();
  await expect(selected).toContainText("Keyword · Platform");
  await expect(search).toBeHidden();
  await page.getByText("Show filters", { exact: true }).click();
  await search.clear();
  await page.getByText("Hide filters", { exact: true }).click();
  await page.getByRole("link", { name: "View role" }).first().click();

  const letter = page.getByRole("textbox", { name: "Cover letter", exact: true });
  await letter.fill("I am interested in learning more about the role and bringing my experience to the team.");
  await letter.focus();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Resume PDF", { exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Review application" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Save draft", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Draft saved." })).toBeVisible();

  const discard = page.getByRole("button", { name: "Discard draft", exact: true });
  await discard.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Discard application draft?" });
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Discard draft" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(discard).toBeFocused();
  await expect(letter).not.toHaveValue("");
});
