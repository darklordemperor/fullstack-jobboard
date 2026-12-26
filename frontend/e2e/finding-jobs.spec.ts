import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string) {
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

const header = "Title,Description,Location,Job type,Work mode,Category,Minimum salary,Maximum salary,Openings,Closing date";
const text = "Prepare bread and cakes every morning, together with a small and friendly team.";
const csv = (...rows: string[]) => ({ name: "jobs.csv", mimeType: "text/csv", buffer: Buffer.from([header, ...rows].join("\r\n")) });

test("imported jobs reach followers and are found in spite of a typing mistake", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await page.goto("/login");
  await signIn(page, "employer@jobboard.com");
  await page.getByRole("link", { name: "Import jobs from a file" }).click();
  const file = page.getByLabel("Choose CSV file");
  await file.setInputFiles(csv(`Bread Specialist,Too short,Bangkok,Full time,,Bakery,20000,25000,,`));
  await expect(page.getByText("Description: 50 to 20,000 characters")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save all as drafts" })).toHaveCount(0);

  await file.setInputFiles(csv(`Bread Specialist,"${text}",Bangkok,Full time,On-site,Bakery,"20,000",25000,2,`, `ผู้ช่วยทำขนมปัง,"${text}",กรุงเทพ,Full time,,Bakery,18000,22000,,`));
  await page.getByRole("button", { name: "Save all as drafts" }).click();
  await expect(page.getByText("Drafts saved: 2")).toBeVisible();
  await page.getByRole("link", { name: "Open job listings" }).click();
  const baker = page.getByRole("row").filter({ hasText: "Bread Specialist" });
  const helper = page.getByRole("row").filter({ hasText: "ผู้ช่วยทำขนมปัง" });
  const id = (await baker.getByRole("link", { name: "Edit", exact: true }).getAttribute("href"))?.split("/").at(-2);

  const { user } = await page.evaluate(async () => ({ user: (await (await fetch("/api/v1/auth/me", { headers: { Accept: "application/json" } })).json()).data }));
  const company = `/jobs/companies/${user.id}`;
  await page.goto("/employer/company-profile");
  await page.getByLabel("Company name", { exact: true }).fill("Bangkok Platform Company");
  await page.getByRole("textbox", { name: "About the company" }).fill("We build accessible tools for teams and support hybrid work in Bangkok.");
  await page.getByRole("button", { name: "Save and publish" }).click();
  await expect(page.getByText("Company profile published.", { exact: true })).toBeVisible();

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const seeker = await context.newPage();
    await seeker.goto(company);
    await seeker.getByRole("button", { name: "Follow this company" }).click();
    await expect(seeker).toHaveURL(/\/login\?next=/);
    await signIn(seeker, "seeker@jobboard.com");
    await expect(seeker).toHaveURL(company);
    await seeker.getByRole("button", { name: "Follow this company" }).click();
    await expect(seeker.getByRole("button", { name: "Following this company", pressed: true })).toBeVisible();

    await page.goto("/employer/jobs");
    for (const row of [baker, helper]) {
      await row.getByRole("button", { name: "Publish", exact: true }).click();
      await expect(row.getByText("Published", { exact: true })).toBeVisible();
    }

    await seeker.goto("/dashboard/notifications");
    await expect(seeker.getByText(/Bangkok Platform Company/).first()).toBeVisible();
    await seeker.goto("/jobseeker/saved-searches");
    await seeker.getByRole("button", { name: "Unfollow Bangkok Platform Company" }).click();
    await expect(seeker.getByText(/You follow no companies yet/)).toBeVisible();

    await seeker.goto("/jobs?keyword=specialsit");
    await expect(seeker.getByText("No jobs match “specialsit”. Showing results for “specialist”.")).toBeVisible();
    await expect(seeker.getByRole("heading", { name: "Bread Specialist" })).toBeVisible();
    // The words are apart in the title, and the place is in another field.
    await seeker.goto(`/jobs?keyword=${encodeURIComponent("ผู้ช่วยขนมปังกรุงเทพ")}`);
    await expect(seeker.getByRole("heading", { name: "ผู้ช่วยทำขนมปัง" })).toBeVisible();

    await seeker.goto(`/jobs/${id}`);
    await expect(seeker.getByRole("region", { name: "Similar jobs" }).getByRole("link", { name: "ผู้ช่วยทำขนมปัง" })).toBeVisible();
    await seeker.getByRole("link", { name: "Compare salaries in this category" }).click();
    // Two jobs of one company are too few to show.
    await expect(seeker.getByText("There are not enough jobs to show salaries here yet.")).toBeVisible();
    expect(await seeker.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  } finally {
    await context.close();
  }

  for (const row of [baker, helper]) {
    await row.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByRole("dialog", { name: "Close job listing?" }).getByRole("button", { name: "Close job listing" }).click();
    await expect(row.getByText("Closed", { exact: true })).toBeVisible();
  }
});
