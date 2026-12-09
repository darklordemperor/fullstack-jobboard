import { expect, test } from "@playwright/test";

test("an employer publishes a company profile and a visitor follows the link from an open job", async ({ page, browser }) => {
  const company = "Bangkok Platform Company";
  const description = "We build accessible tools for teams and support hybrid work in Bangkok.";
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("employer@jobboard.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/employer/jobs");
  await page.getByRole("link", { name: "Company profile", exact: true }).click();
  await page.getByLabel("Company name", { exact: true }).fill(company);
  await page.getByLabel("About the company", { exact: true }).fill(description);
  await page.getByLabel("Company website", { exact: true }).fill("https://company.example.com");
  await page.getByLabel("Company logo", { exact: true }).setInputFiles({
    name: "company.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAKklEQVR42mNk87NmIAUwMZAIaK+BBZmzcOlUrIrio7MHsx+GgwbGYZCWAPeqBD/hbhUKAAAAAElFTkSuQmCC", "base64"),
  });
  await page.getByRole("button", { name: "Save and publish" }).click();
  await expect(page.getByText("Company profile published.", { exact: true })).toBeVisible();
  const publicPath = await page.getByRole("link", { name: "View public profile" }).getAttribute("href");
  expect(publicPath).toMatch(/^\/jobs\/companies\/\d+$/);

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const visitor = await context.newPage();
    await visitor.goto(publicPath!);
    await expect(visitor.getByRole("heading", { name: company, exact: true })).toBeVisible();
    await expect(visitor.getByText(description)).toBeVisible();
    await expect(visitor.getByRole("link", { name: "Visit company website" })).toHaveAttribute("href", "https://company.example.com");
    await expect.poll(() => visitor.getByRole("img", { name: `${company} logo` }).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await visitor.getByRole("region", { name: "Open jobs" }).getByRole("link", { name: "View role" }).first().click();
    await expect(visitor).toHaveURL(/\/jobs\/\d+$/);
    await visitor.getByRole("link", { name: company, exact: true }).click();
    await expect(visitor).toHaveURL(publicPath!);

    const logoPath = publicPath!.replace("/jobs/companies/", "/api/v1/companies/") + "/logo";
    const firstCard = visitor.getByRole("article").first();
    const cardLogo = firstCard.locator(`img[src$="${logoPath}"]`);
    const buildingIcon = firstCard.locator('[style*="building.svg"]');

    await visitor.goto("/jobs");
    await cardLogo.scrollIntoViewIfNeeded();
    await cardLogo.evaluate((img: HTMLImageElement) => img.decode());
    await expect(buildingIcon).toHaveCount(0);
    expect((await context.cookies()).map((cookie) => cookie.name)).not.toContain("job_board_session");

    const logoRequest = `**${logoPath}`;
    await visitor.route(logoRequest, (route) => route.fulfill({ status: 404 }));
    await visitor.reload();
    await expect(buildingIcon).toBeVisible();
    await expect(cardLogo).toHaveCount(0);
    await visitor.unroute(logoRequest);

    await visitor.goto("/login");
    await expect(visitor.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
    await visitor.getByLabel("Email", { exact: true }).fill("seeker@jobboard.com");
    await visitor.getByLabel("Password", { exact: true }).fill("password");
    await visitor.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(visitor).toHaveURL("/jobseeker/browse");
    await cardLogo.scrollIntoViewIfNeeded();
    await cardLogo.evaluate((img: HTMLImageElement) => img.decode());
  } finally {
    await context.close();
  }
});
