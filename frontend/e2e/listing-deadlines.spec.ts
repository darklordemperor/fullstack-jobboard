import { expect, test } from "@playwright/test";

test("an employer can publish and extend a deadline shown on the public listing", async ({ page }) => {
  const title = `Application deadline role ${Date.now()}`;
  const deadline = new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10);
  const extension = new Date(Date.now() + 9 * 86_400_000).toISOString().slice(0, 10);

  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("employer@jobboard.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/employer/jobs");
  await page.goto("/employer/jobs/new");
  await page.getByLabel("Job title").fill(title);
  await page.getByRole("combobox", {name:"Work mode", exact:true}).selectOption("remote");
  await page.getByLabel("Location").fill("Bangkok");
  await page.getByLabel("Category").fill("Engineering");
  await page.getByLabel("Description").fill("Build products and improve hiring analytics across the engineering team.");
  await page.getByLabel("Application deadline", { exact: true }).fill(deadline);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL("/employer/jobs");

  const listing = page.getByRole("row").filter({ hasText: title });
  const id = (await listing.getByRole("link", { name: "Edit", exact: true }).getAttribute("href"))?.split("/").at(-2);
  expect(id).toMatch(/^\d+$/);
  await listing.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(listing.getByText("Published", { exact: true })).toBeVisible();
  await page.goto(`/jobs/${id}`);
  await expect(page.getByText("Application deadline", { exact: true })).toBeVisible();
  const posting = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent() ?? "{}");
  expect(posting).toMatchObject({ "@type": "JobPosting", title, employmentType: "FULL_TIME", jobLocationType: "TELECOMMUTE" });
  await expect(page.locator(`time[datetime="${deadline}"]`)).toBeVisible();

  await page.goto(`/employer/jobs/${id}/edit`);
  await expect(page.getByLabel("Application deadline", { exact: true })).toHaveValue(deadline);
  await expect(page.getByRole("combobox", {name:"Work mode", exact:true})).toHaveValue("remote");
  await page.getByLabel("Application deadline", { exact: true }).fill(extension);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL("/employer/jobs");
  await page.goto(`/jobs/${id}`);
  await expect(page.locator(`time[datetime="${extension}"]`)).toBeVisible();

  await page.goto("/employer/jobs");
  await listing.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("dialog", { name: "Close job listing?" }).getByRole("button", { name: "Close job listing" }).click();
  await expect(listing.getByText("Closed", { exact: true })).toBeVisible();
  await page.goto(`/employer/jobs/${id}/preview`);
  const rounds = page.getByRole("region", { name: "Recruiting rounds" });
  await rounds.getByLabel("New round application deadline").fill(extension);
  await rounds.getByRole("button", { name: "Create next round draft" }).click();
  await expect(page).toHaveURL(/\/employer\/jobs\/\d+\/edit$/);
  expect(new URL(page.url()).pathname).not.toBe(`/employer/jobs/${id}/edit`);
  await expect(page.getByLabel("Application deadline", { exact: true })).toHaveValue(extension);
  await page.goto(`/employer/jobs/${id}/preview`);
  await expect(rounds.getByText(/Round 1 · closed/)).toBeVisible();
  await expect(rounds.getByText(/Round 2 · draft/)).toBeVisible();
  const comparison = rounds.getByRole("table", { name: "Recruiting round comparison" });
  const rows = await comparison.getByRole("row").all();
  const downloadStarted = page.waitForEvent("download");
  await rounds.getByRole("button", { name: "Download round comparison CSV" }).click();
  const stream = await (await downloadStarted).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const [, ...csvRows] = Buffer.concat(chunks).toString("utf8").trim().split(/\r?\n/);
  const displayed = await Promise.all(rows.slice(1).map(async (row) => [
    await row.getByRole("rowheader").innerText(),
    ...await row.getByRole("cell").allTextContents(),
  ]));
  expect(csvRows.map((row) => row.split(",").filter((_, index) => index !== 1))).toEqual(displayed);
});
