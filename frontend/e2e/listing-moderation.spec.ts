import { expect, test, type Page } from "@playwright/test";

test.use({ actionTimeout: 15_000 });

async function signIn(page: Page, email: string, destination: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(destination);
}

test("a candidate reports a listing and an employer revises it until a moderator approves", async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000);
  const admin = await browser.newPage({ baseURL });
  const employer = await browser.newPage({ baseURL });

  try {
    await signIn(page, "hiring-target-1@jobboard.test", "/jobseeker/browse");
    await page.getByRole("link", { name: "View role" }).first().click();
    await expect(page).toHaveURL(/\/jobseeker\/browse\/\d+$/);
    const title = await page.getByRole("heading", { level: 1 }).innerText();
    const listingId = new URL(page.url()).pathname.split("/").at(-1);
    const publicPath = `/jobs/${listingId}`;
    const reportText = "The listing asks candidates to pay a fee before an interview.";
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByText("Report this listing", { exact: true }).click();
    await page.getByLabel("Report reason").selectOption("suspected_scam");
    await page.getByLabel("Describe the issue").fill(reportText);
    await page.getByRole("button", { name: "Send report" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Your report was submitted for review." })).toBeVisible();

    await signIn(admin, "admin@jobboard.com", "/admin/dashboard");
    await admin.getByRole("link", { name: "Listing reports", exact: true }).click();
    await admin.getByRole("link", { name: `${title} · Report`, exact: false }).click();
    await expect(admin.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(admin.getByText(reportText)).toBeVisible();
    await expect(admin.getByRole("heading", { name: "Listing at the time of the report" })).toBeVisible();

    await admin.getByRole("combobox", { name: "Decision", exact: true }).selectOption("hide");
    await admin.getByLabel("Decision reason").fill("Review confirmed the payment request.");
    await admin.getByLabel("Employer feedback").fill("Remove the fee request and clarify your recruitment process.");
    await admin.getByRole("button", { name: "Save decision" }).click();
    await expect(admin.getByRole("region", { name: "Review history" })).toContainText("Listing hidden");
    expect((await page.goto(publicPath))?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Job listing unavailable" })).toBeVisible();

    await signIn(employer, "employer@jobboard.com", "/employer/jobs");
    const row = employer.getByRole("row").filter({ hasText: title });
    await expect(row.getByText("Hidden by moderation")).toBeVisible();
    await expect(row.getByText("Published", { exact: true })).toBeVisible();
    await row.getByRole("link", { name: "Edit", exact: true }).click();
    await expect(employer.getByText("Remove the fee request and clarify your recruitment process.")).toBeVisible();
    await expect(employer.getByText(reportText)).toHaveCount(0);
    await expect(employer.getByText("Review confirmed the payment request.")).toHaveCount(0);
    const revisedDescription = "Join the team and build reliable services. The interview process does not involve any fees.";
    await employer.getByLabel("Description", { exact: true }).fill(revisedDescription);
    await employer.getByRole("button", { name: "Save and submit for review" }).click();
    await expect(employer.getByRole("heading", { name: "Revision awaiting review" })).toBeVisible();
    expect((await page.goto(publicPath))?.status()).toBe(404);

    await admin.getByRole("link", { name: /Back to listing reports/ }).click();
    await expect(admin.getByText("No reports match this status.")).toBeVisible();
    await admin.getByRole("combobox", { name: "Report status" }).selectOption("revision_pending");
    await admin.getByRole("link", { name: `${title} · Report`, exact: false }).click();
    await expect(admin.getByRole("region", { name: "Employer revision" })).toContainText(revisedDescription);
    await admin.getByRole("combobox", { name: "Decision", exact: true }).selectOption("request_changes");
    await admin.getByLabel("Decision reason").fill("An additional clarification is needed.");
    await admin.getByLabel("Employer feedback").fill("Describe the interview stages.");
    await admin.getByRole("button", { name: "Save decision" }).click();
    await expect(admin.getByRole("region", { name: "Review history" })).toContainText("Changes requested");
    await employer.getByRole("button", { name: "Check review status" }).click();
    await expect(employer.getByText("Describe the interview stages.")).toBeVisible();
    const approvedDescription = revisedDescription + " Candidates attend one technical interview.";
    await employer.getByLabel("Description", { exact: true }).fill(approvedDescription);
    await employer.getByRole("button", { name: "Save and submit for review" }).click();
    await expect(employer.getByRole("heading", { name: "Revision awaiting review" })).toBeVisible();
    await admin.reload();
    await expect(admin.getByRole("region", { name: "Employer revision" })).toContainText(approvedDescription);
    await admin.getByRole("combobox", { name: "Decision", exact: true }).selectOption("restore");
    await admin.getByLabel("Decision reason").fill("The employer corrected the listing.");
    await admin.getByRole("button", { name: "Save decision" }).click();
    const history = admin.getByRole("region", { name: "Review history" });
    await expect(history).toContainText("Listing restored");
    await expect(history).toContainText("Listing hidden");
    await expect(history).toContainText("The employer corrected the listing.");

    expect((await page.goto(publicPath))?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(page.getByText(approvedDescription, { exact: true })).toBeVisible();
    await employer.getByRole("button", { name: "Check review status" }).click();
    await expect(employer.getByRole("heading", { name: "Revision approved" })).toBeVisible();
    await employer.getByRole("link", { name: /Back to job listings/ }).click();
    await expect(row.getByText("Published", { exact: true })).toBeVisible();
    await expect(row.getByText("Hidden by moderation")).toHaveCount(0);
  } finally {
    await Promise.all([admin.close(), employer.close()]);
  }
});
