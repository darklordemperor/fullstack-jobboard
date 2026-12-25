import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test("a candidate can find and sign out another device", async ({ page, browser }) => {
  const other = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const phone = await other.newPage();
    await signIn(phone, "seeker@jobboard.com");
    await signIn(page, "seeker@jobboard.com");

    await page.getByRole("button", { name: /Account settings/ }).click();
    await page.getByRole("link", { name: "Where you're signed in" }).click();
    await expect(page).toHaveURL(/\/dashboard\/sessions$/);
    await expect(page.getByText("This device", { exact: true })).toHaveCount(1);
    await page.getByRole("button", { name: "Sign out everywhere else" }).click();
    await expect(page.getByText("You are not signed in anywhere else.")).toBeVisible();

    await phone.reload();
    await expect(phone).toHaveURL(/\/login/);
    await signIn(phone, "seeker@jobboard.com");
    await phone.goto("/dashboard/sessions");
    await expect(phone.getByRole("button", { name: /^Sign out this device/ })).toBeVisible();
    expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  } finally {
    await other.close();
  }
});

// The test server does not require two-factor sign-in, so this changes only what the page is told.
test("an admin who still has to set up two-factor sign-in sees only the setup", async ({ page }) => {
  await page.route("**/api/v1/auth/me", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({ response, json: { ...body, data: { ...body.data, twoFactorSetupRequired: true } } });
  });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("admin@jobboard.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Protect your admin account" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Set up two-factor sign-in" })).toBeVisible();
});
