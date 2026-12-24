import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

const visits = [
  { who: "guest", email: null, paths: ["/jobs", "/login", "/register"] },
  { who: "candidate", email: "seeker@jobboard.com", paths: ["/jobseeker/dashboard", "/jobseeker/browse", "/dashboard/notifications"] },
  { who: "employer", email: "employer@jobboard.com", paths: ["/employer/dashboard", "/employer/analytics", "/employer/company-profile"] },
  { who: "admin", email: "admin@jobboard.com", paths: ["/admin/dashboard", "/admin/users"] },
];

for (const { who, email, paths } of visits) {
  test(`${who} pages work under the content security policy`, async ({ page }) => {
    const blocked: string[] = [];
    page.on("console", (message) => { if (/content security policy/i.test(message.text())) blocked.push(message.text()); });
    if (email) await signIn(page, email);

    for (const path of paths) {
      const response = await page.goto(path);
      expect(response?.headers()["content-security-policy"]).toMatch(/script-src 'self' 'nonce-/);
      expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
      expect(response?.headers()["x-powered-by"]).toBeUndefined();
      await expect(page.getByRole("heading").first()).toBeVisible();
    }
    expect(blocked).toEqual([]);
  });
}

test("an injected script does not run", async ({ page }) => {
  await page.goto("/jobs");
  await page.evaluate(() => {
    const holder = document.createElement("div");
    holder.innerHTML = '<img src="/missing.png" onerror="window.injected = true">';
    document.body.append(holder);
  });
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => "injected" in window)).toBe(false);
});
