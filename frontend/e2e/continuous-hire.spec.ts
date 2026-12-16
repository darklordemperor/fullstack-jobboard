import { randomUUID } from "node:crypto";
import { expect as baseExpect, test, type Page } from "@playwright/test";
import type { components } from "../src/infrastructure/http/generated/openapi";

const expect = baseExpect.configure({ timeout: 25_000 });

async function signIn(page: Page, email: string, landing: string) {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(landing);
}

test("a directly scheduled interview leads to an accepted offer and a hired applicant", async ({ page: employer, browser, baseURL, browserName }) => {
  test.setTimeout(150_000);
  const title = `Direct hiring journey ${randomUUID()}`;
  const candidateEmail = "hiring-target-1@jobboard.test";
  const candidate = await browser.newPage({ baseURL });

  try {
    await signIn(employer, "employer@jobboard.com", "/employer/jobs");
    await employer.goto("/employer/jobs/new");
    await employer.getByLabel("Job title").fill(title);
    await employer.getByLabel("Location").fill("Bangkok");
    await employer.getByLabel("Category").fill("Engineering");
    await employer.getByLabel("Description").fill("Work with our engineering team to build and maintain recruiting software.");
    await employer.getByRole("button", { name: "Save draft" }).click();
    await expect(employer).toHaveURL("/employer/jobs");
    const listing = employer.getByRole("row").filter({ hasText: title });
    const applicantsLink = listing.getByRole("link", { name: /^Applicants/ });
    const applicantsPath = await applicantsLink.getAttribute("href");
    const jobId = applicantsPath?.split("/").at(-2);
    expect(jobId).toMatch(/^\d+$/);
    const published = employer.waitForResponse((response) =>
      response.request().method() === "POST" && new URL(response.url()).pathname === `/api/v1/employer/job-listings/${jobId}/publish`,
    );
    await listing.getByRole("button", { name: "Publish", exact: true }).click();
    expect((await published).ok()).toBe(true);
    await expect(listing.getByText("Published", { exact: true })).toBeVisible();

    await signIn(candidate, candidateEmail, "/jobseeker/browse");
    await candidate.goto(`/jobseeker/browse/${jobId}`);
    await candidate.getByLabel("Cover letter").fill("I have experience building and testing recruiting software and would welcome an interview.");
    await candidate.getByRole("button", { name: "Review application" }).press("Enter");
    await expect(candidate.getByRole("heading", { name: "Review your application" })).toBeFocused();
    const submission = candidate.waitForResponse((response) =>
      response.request().method() === "POST" && response.url().endsWith(`/job-listings/${jobId}/applications`),
    );
    await candidate.getByRole("button", { name: "Submit application" }).press("Enter");
    const response = await submission;
    expect(response.status()).toBe(201);
    await expect(candidate.getByText("Application submitted", { exact: true })).toBeFocused();
    const { data }: components["schemas"]["JobApplicationEnvelope"] = await response.json();
    const applicationId = data.id;

    await applicantsLink.click();
    const applicant = employer.getByRole("article").filter({ hasText: candidateEmail });
    await applicant.getByRole("combobox").selectOption("shortlisted");
    const interviewDate = new Date();
    const daysBeforeInterview = { chromium: 47, firefox: 48, webkit: 49 };
    interviewDate.setUTCDate(interviewDate.getUTCDate() + daysBeforeInterview[browserName]);
    interviewDate.setUTCHours(11, 15, 0, 0);
    await employer.getByLabel("Date and time").fill(interviewDate.toISOString().slice(0, 16));
    await employer.getByLabel("Meeting link or location").fill("Room 47");
    await employer.getByRole("button", { name: "Send interview invitation" }).click();
    await expect(employer.getByText("Interview scheduled and invitation queued.")).toBeVisible();

    await candidate.goto("/jobseeker/applications");
    const pendingActions = candidate.getByRole("region", { name: "Action required" });
    await pendingActions.getByRole("link", { name: `Confirm interview · ${title}` }).click();
    const interview = candidate.getByRole("article").filter({ hasText: title });
    await expect(interview).toBeFocused();
    await interview.getByRole("button", { name: "Confirm attendance" }).click();
    await expect(interview.getByText("Confirmed", { exact: true }).first()).toBeVisible();

    await employer.goto(`/employer/applications/${applicationId}`);
    await employer.getByRole("button", { name: "Create job offer" }).click();
    await employer.getByLabel("Offer terms", { exact: true }).fill("Full-time engineer, starting next month.");
    await employer.getByRole("button", { name: "Send job offer" }).click();
    await expect(employer.getByRole("heading", { name: "Job offer awaiting response" })).toBeVisible();

    await candidate.goto("/jobseeker/applications");
    await pendingActions.getByRole("link", { name: `Respond to offer · ${title}` }).click();
    await expect(candidate.getByRole("region", { name: "Next step" })).toContainText("Review and respond to the offer");
    await candidate.getByRole("button", { name: "Switch to Thai", exact: true }).click();
    await expect(candidate.getByRole("region", { name: "ขั้นตอนถัดไป" })).toContainText("ตรวจสอบและตอบข้อเสนองาน");
    await expect(candidate.getByRole("heading", { name: "ข้อเสนองานกำลังรอคำตอบ" })).toBeVisible();
    await candidate.getByRole("button", { name: "เปลี่ยนเป็นภาษาอังกฤษ", exact: true }).click();
    await candidate.getByRole("button", { name: "Accept offer", exact: true }).press("Enter");
    const confirmation = candidate.getByRole("dialog", { name: "Accept job offer?" });
    await expect(confirmation.getByRole("button", { name: "Cancel" })).toBeFocused();
    await candidate.keyboard.press("Tab");
    await expect(confirmation.getByRole("button", { name: "Accept offer" })).toBeFocused();
    await candidate.keyboard.press("Enter");
    await expect(candidate.getByText("You accepted the job offer.", { exact: true })).toBeFocused();
    await expect(candidate.getByRole("heading", { name: "Job offer accepted" })).toBeVisible();

    for (const view of [candidate, employer]) {
      await view.reload();
      await expect(view.getByText("Hired", { exact: true }).first()).toBeVisible();
      await expect(view.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    }

    if (process.env.PLAYWRIGHT_PRIVATE_FILE_SCAN === "1") {
      test.setTimeout(240_000);
      const candidateMessages = candidate.locator("#application-messages");
      await candidateMessages.getByLabel("Write a message").fill("Here is my supporting document.");
      await candidateMessages.getByLabel("Attach a PDF (up to 5 MB)").setInputFiles({
        name: "staging-support.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n"),
      });
      await candidateMessages.getByRole("button", { name: "Send message" }).click();
      await expect(candidateMessages.getByText("staging-support.pdf", { exact: true })).toBeVisible();

      const employerMessages = employer.locator("#application-messages");
      await expect(async () => {
        await employerMessages.getByRole("button", { name: "Refresh messages" }).click();
        await expect(employerMessages.getByRole("button", { name: "Download attachment" })).toBeVisible({ timeout: 1000 });
      }).toPass({ timeout: 95_000, intervals: [1000, 2000, 5000] });
      const download = employer.waitForEvent("download");
      await employerMessages.getByRole("button", { name: "Download attachment" }).click();
      expect((await download).suggestedFilename()).toBe("staging-support.pdf");
    }
  } finally {
    await candidate.close();
  }
});
