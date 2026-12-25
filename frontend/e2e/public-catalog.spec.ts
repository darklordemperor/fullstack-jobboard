import { expect, test } from "@playwright/test";

test("guests can filter share and open a job, then return to it after signing in", async ({ page, browser }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/jobs$/);
  await expect(page.getByRole("heading", { name: "Browse jobs" })).toBeVisible();

  await page.getByLabel("Sort by").selectOption("salary_desc");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/sort=salary_desc/);
  await page.getByRole("link", { name: "Next", exact: true }).click();
  await expect(page).toHaveURL(/sort=salary_desc.*page=2/);
  await expect(page.getByLabel("Sort by")).toHaveValue("salary_desc");
  await expect(page.getByText("Page 2 of 2")).toBeVisible();

  await page.getByRole("link", { name: "View role" }).first().click();
  await expect(page).toHaveURL(/\/jobs\/\d+\?source=search$/);
  const detailUrl = page.url();
  const title = await page.getByRole("heading", { level: 1 }).innerText();
  const guest = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const mobile = await guest.newPage();
    const response = await mobile.goto(detailUrl);
    expect(response?.status()).toBe(200);
    await expect(mobile.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(mobile).toHaveTitle(/JobBoard$/);
    const canonical = await mobile.locator('link[rel="canonical"]').getAttribute("href");
    expect(new URL(canonical ?? "").pathname).toBe(new URL(detailUrl).pathname);
    const sitemap = await mobile.request.get("/sitemap.xml");
    expect(sitemap.ok()).toBe(true);
    expect(await sitemap.text()).toContain(`<loc>${canonical}</loc>`);
    const width = await mobile.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(390);
  } finally {
    await guest.close();
  }

  await page.getByRole("link", { name: "Apply now" }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("Email", { exact: true }).fill("seeker@jobboard.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${new URL(detailUrl).pathname.replace("/jobs/", "/jobseeker/browse/")}?source=search`);
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
});

test("registration keeps the selected role and explains the verification requirement", async ({ page }) => {
  await page.goto("/jobs");
  await page.getByRole("link", { name: "View role" }).first().click();
  await expect(page).toHaveURL(/\/jobs\/\d+\?source=search$/);
  const jobId = new URL(page.url()).pathname.split("/").pop();
  await page.getByRole("link", { name: "Apply now" }).click();
  await page.getByRole("main").getByRole("link", { name: "Create one" }).click();
  await expect(page).toHaveURL(/\/register\?next=/);

  await page.getByLabel("Name", { exact: true }).fill("Public Catalog Applicant");
  await page.getByLabel("Email", { exact: true }).fill(`catalog-${Date.now()}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill("catalog-password");
  await page.getByLabel("Confirm password", { exact: true }).fill("catalog-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(`/jobseeker/browse/${jobId}?source=search`);

  await expect(page.getByRole("heading", { name: "Verify your email to apply" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Resend link" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit application" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Review application" })).toHaveCount(0);
});

test("missing public listings return a readable 404", async ({ page }) => {
  const response = await page.goto("/jobs/999999");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Job listing unavailable" })).toBeVisible();
});

test("a job can be shared by link and has a preview picture", async ({ page, browser }) => {
  await page.goto("/jobs");
  await page.getByRole("link", { name: "View role" }).first().click();
  await expect(page).toHaveURL(/\/jobs\/\d+\?source=search$/);
  const link = `${new URL(page.url()).origin}${new URL(page.url()).pathname}`;

  // Record what the page copies or shares, because real clipboards and share menus differ by browser.
  const record = `window.sent = []; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text) => { window.sent.push(text); } } });
    Object.defineProperty(navigator, "share", { value: async (data) => { window.sent.push("menu " + data.url); } });`;
  const sent = (target: typeof page) => target.evaluate(() => (window as unknown as { sent: string[] }).sent);
  await page.addInitScript(record);
  await page.reload();
  await page.getByRole("button", { name: "Share this job" }).click();
  await expect(page.getByText("Link copied")).toBeVisible();
  expect(await sent(page)).toEqual([link]);

  const picture = await page.locator('meta[property="og:image"]').getAttribute("content");
  const response = await page.request.get(`${new URL(picture ?? "").pathname}${new URL(picture ?? "").search}`);
  expect(response.headers()["content-type"]).toBe("image/png");
  expect((await response.body()).length).toBeGreaterThan(5_000);

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: test.info().project.name === "chromium" });
  try {
    const mobile = await phone.newPage();
    await mobile.addInitScript(record);
    await mobile.goto(link);
    const coarse = await mobile.evaluate(() => matchMedia("(pointer: coarse)").matches);
    await mobile.getByRole("button", { name: "Share this job" }).click();
    await expect.poll(() => sent(mobile)).toEqual([coarse ? `menu ${link}` : link]);
    expect(await mobile.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  } finally {
    await phone.close();
  }
});
