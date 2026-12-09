import { expect, test } from "@playwright/test";

test.use({ actionTimeout: 15_000 });

test("a candidate saves public filters, controls the digest and opens matching jobs from Notifications", async ({ page }) => {
  test.setTimeout(120_000);
  const keyword = "Platform & APIs";
  const savedName = "Remote platform jobs";

  await page.goto("/jobs");
  const publicFilters = page.getByRole("form", { name: "Job search filters" });
  await publicFilters.getByRole("searchbox", { name: "Search jobs" }).fill(keyword);
  const location = await publicFilters.getByLabel("Location").locator("option").nth(1).innerText();
  await publicFilters.getByLabel("Location").selectOption(location);
  await publicFilters.getByRole("checkbox", { name: "Remote", exact: true }).check();
  await publicFilters.getByLabel("Salary ceiling (THB / month)").fill("60000");
  await publicFilters.getByRole("button", { name: "Save this search" }).click();
  await expect(page).toHaveURL((url) => {
    const next = url.searchParams.get("next");
    return url.pathname === "/login" && Boolean(next?.startsWith("/jobseeker/browse?"));
  });

  await page.getByLabel("Email", { exact: true }).fill("saved-search@jobboard.test");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Search", exact: true })).toHaveValue(keyword);
  await expect(page.getByRole("combobox", { name: "Location", exact: true })).toHaveValue(location);
  await expect(page.getByRole("checkbox", { name: "Remote", exact: true })).toBeChecked();
  await expect(page.getByRole("spinbutton", { name: "Maximum starting salary" })).toHaveValue("60000");
  await page.getByLabel("Search name").fill(savedName);
  const optIn = page.getByRole("checkbox", { name: "Send a daily in-app digest for new matches" });
  await expect(optIn).not.toBeChecked();
  await optIn.check();
  await page.getByRole("button", { name: "Save search", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Search saved." })).toBeVisible();
  await page.getByRole("link", { name: "View saved searches" }).click();

  const saved = page.getByRole("article").filter({ has: page.getByRole("heading", { name: savedName }) });
  await expect(saved).toContainText(keyword);
  await expect(saved).toContainText("Daily digest on");
  await saved.getByRole("button", { name: "Turn off digest" }).click();
  await expect(saved).toContainText("Daily digest off");
  await page.reload();
  await expect(saved).toContainText("Daily digest off");
  await saved.getByRole("link", { name: "Open search" }).click();
  await expect(page.getByRole("searchbox", { name: "Search", exact: true })).toHaveValue(keyword);
  await expect(page.getByRole("checkbox", { name: "Remote", exact: true })).toBeChecked();

  await page.getByRole("button", { name: /^Notifications/ }).click();
  const digest = page.getByRole("listitem").filter({ hasText: "Daily fixture search" });
  const detailsLink = digest.getByRole("link", { name: "View details" });
  const href = await detailsLink.getAttribute("href");
  const digestUrl = new URL(href ?? "", page.url());
  expect(digestUrl.searchParams.get("keyword")).toBeTruthy();
  await detailsLink.click();
  await expect(page.getByRole("searchbox", { name: "Search", exact: true })).toHaveValue(digestUrl.searchParams.get("keyword") ?? "");

  await page.getByRole("link", { name: "Saved searches", exact: true }).click();
  await saved.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("dialog", { name: "Remove saved search?" }).getByRole("button", { name: "Remove search" }).click();
  await expect(saved).toHaveCount(0);
});
