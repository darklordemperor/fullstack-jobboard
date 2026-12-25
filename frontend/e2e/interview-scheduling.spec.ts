import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  const loginResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/auth/login") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  expect((await loginResponse).ok()).toBe(true);
}

test("candidate and employer manage the interview lifecycle across both roles", async ({ page, browser, baseURL }, testInfo) => {
  test.setTimeout(180_000);
  async function saveCalendar(button: Locator, fileName: string): Promise<string> {
    const pending = page.waitForEvent("download");
    await button.click();
    const path = testInfo.outputPath(fileName);
    await (await pending).saveAs(path);
    return readFile(path, "utf8");
  }

  await signIn(page, "seeker@jobboard.com");
  await expect(page).toHaveURL(/\/jobseeker\/browse$/);

  await page.getByRole("button", { name: "Save job" }).first().click();
  await expect(page.getByRole("button", { name: "Remove bookmark" }).first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByRole("link", { name: "View role" }).first().click();
  await expect(page).toHaveURL(/\/jobseeker\/browse\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Saved job" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const jobId = new URL(page.url()).pathname.split("/").pop();
  expect(jobId).toMatch(/^\d+$/);

  await page.getByLabel("Cover letter").fill(
    "I have relevant experience building reliable backend systems and collaborating with product teams. I would welcome the opportunity to discuss this role.",
  );
  const applicationResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/job-listings/") &&
      response.url().endsWith("/applications") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Review application" }).click();
  await page.getByRole("button", { name: "Submit application" }).click();
  expect((await applicationResponse).status()).toBe(201);
  await expect(page.getByRole("status")).toContainText("Application submitted");

  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);

  await signIn(page, "employer@jobboard.com");
  await expect(page).toHaveURL(/\/employer\/jobs$/);
  await expect(page.getByLabel("Search owned job listings")).toBeVisible();
  await expect(page.getByRole("region", { name: "Job listings" })).toBeVisible();
  await expect(page.getByText(/\d+ applicants?/).first()).toBeVisible();

  await page.getByRole("button", { name: "Close", exact: true }).first().click();
  const confirmDialog = page.getByRole("dialog", { name: "Close job listing?" });
  await expect(confirmDialog).toBeVisible();
  await confirmDialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(confirmDialog).toBeHidden();

  await page.goto(`/employer/jobs/${jobId}/applicants`);

  // The delayed search reloads the list, which would empty a form filled in before it.
  const searchResponse = page.waitForResponse((response) => response.url().includes("/applications?search=Seeker"));
  await page.getByPlaceholder("Search name, email, or cover letter…").fill("Seeker User");
  await searchResponse;
  await expect(page.getByRole("link", { name: "seeker@jobboard.com", exact: true })).toBeVisible();

  const shortlistResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/employer/applications/") &&
      response.url().endsWith("/status") &&
      response.request().method() === "PATCH",
  );
  await page.getByLabel("Update Seeker User application status").selectOption("shortlisted");
  expect((await shortlistResponse).ok()).toBe(true);
  await expect(page.getByRole("button", { name: "Send interview invitation" })).toBeVisible();

  const future = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  future.setUTCHours(10, 0, 0, 0);
  const localDateTime = future.toISOString().slice(0, 16);

  await page.getByLabel("Date and time").fill(localDateTime);
  await page.getByLabel("Duration").selectOption("60");
  await page.getByLabel("Meeting link or location").fill("https://meet.example/e2e-interview");
  await page.getByLabel("Candidate notes").fill("Bring one recent system design example.");
  const scheduleResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/employer/applications/") &&
      response.url().endsWith("/interviews") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Send interview invitation" }).click();
  expect((await scheduleResponse).status()).toBe(201);
  await expect(page.getByRole("status")).toContainText("Interview scheduled");

  const conflictResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/employer/applications/") &&
      response.url().endsWith("/interviews") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Send interview invitation" }).click();
  expect((await conflictResponse).status()).toBe(422);
  await expect(page.getByRole("alert").filter({ hasText: "overlapping interview" })).toBeVisible();

  const workspaceNav = page.getByRole("navigation", { name: "Workspace navigation" });
  await workspaceNav.getByRole("link", { name: "Interviews", exact: true }).click();
  await expect(page).toHaveURL(/\/employer\/interviews$/);
  await expect(page.getByRole("heading", { name: "Interview schedule" })).toBeVisible();
  await expect(page.getByText("Seeker User", { exact: true })).toBeVisible();
  await expect(page.locator("span").filter({ hasText: /^Awaiting confirmation$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add to calendar (.ics)" }).first()).toBeVisible();

  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);

  await signIn(page, "seeker@jobboard.com");
  await expect(page).toHaveURL(/\/jobseeker\/browse$/);
  await expect(page.getByRole("button", { name: "Remove bookmark" }).first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: /Saved only/ }).click();
  await expect(page.getByRole("button", { name: /Saved only/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "1 saved job", exact: true })).toBeVisible();

  await page.goto(`/jobseeker/browse/${jobId}`);
  await expect(page.getByRole("status")).toContainText("Application on file");
  await expect(page.getByRole("status")).toContainText("Shortlisted");

  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/jobseeker\/browse$/);

  await page.getByRole("button", { name: "Account settings", exact: true }).click();
  const accountDialog = page.getByRole("dialog", { name: "Account settings" });
  await expect(accountDialog).toBeVisible();
  await accountDialog.getByLabel("Full name").fill("Seeker User Updated");
  const profileResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/auth/profile") &&
      response.request().method() === "PATCH",
  );
  await accountDialog.getByRole("button", { name: "Save changes", exact: true }).click();
  expect((await profileResponse).ok()).toBe(true);
  await expect(accountDialog.getByRole("status")).toContainText("Account profile updated.");
  await accountDialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(accountDialog).toBeHidden();
  await expect(page.getByText("Seeker User Updated", { exact: true })).toBeVisible();

  const candidateInterviewsResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/jobseeker/interviews") &&
      response.request().method() === "GET",
  );
  await workspaceNav.getByRole("link", { name: "My interviews", exact: true }).click();
  await expect(page).toHaveURL(/\/jobseeker\/interviews$/);
  expect((await candidateInterviewsResponse).ok()).toBe(true);
  const candidateInterview = page.getByRole("article").filter({ hasText: "Local schedule" });
  await expect(candidateInterview.getByText("Action required", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add to calendar (.ics)" }).first()).toBeVisible();
  const confirmationResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/jobseeker/interviews/") &&
      response.url().endsWith("/confirm") &&
      response.request().method() === "PATCH",
  );
  await page.getByRole("button", { name: "Confirm attendance" }).click();
  expect((await confirmationResponse).ok()).toBe(true);
  await expect(candidateInterview.getByText("Confirmed", { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "My interviews" })).toBeVisible();
  await expect(candidateInterview.getByText("Confirmed", { exact: true })).toBeVisible();
  const horizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(horizontalOverflow).toBeLessThanOrEqual(1);

  const candidateTime = candidateInterview.locator("p").filter({ hasText: /\d{1,2}:\d{2}/ }).first();
  const originalTime = await candidateTime.innerText();
  const originalCalendar = await saveCalendar(candidateInterview.getByRole("button", { name: "Add to calendar (.ics)" }), "interview-original.ics");
  const employer = await browser.newPage({ baseURL });
  try {
    await signIn(employer, "employer@jobboard.com");
    await expect(employer).toHaveURL(/\/employer\/jobs$/);
    await employer.goto("/employer/interviews");
    const employerInterview = employer.getByRole("article").filter({ hasText: "Seeker User Updated" });
    await expect(employerInterview.getByText("Confirmed", { exact: true })).toBeVisible();
    await expect(employerInterview.getByRole("button", { name: "Mark no-show" })).toHaveCount(0);
    await expect(employerInterview.getByRole("button", { name: "Mark completed" })).toHaveCount(0);

    async function propose(daysAfterOriginal: number, reason: string) {
      const proposed = new Date(future.getTime() + daysAfterOriginal * 24 * 60 * 60 * 1000);
      await candidateInterview.getByRole("button", { name: "Request reschedule" }).click();
      await candidateInterview.getByLabel("Proposed date and time").fill(proposed.toISOString().slice(0, 16));
      await candidateInterview.getByLabel("Reason (optional)").fill(reason);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      await candidateInterview.getByRole("button", { name: "Send reschedule request" }).click();
      await expect(candidateInterview.getByRole("heading", { name: "Reschedule request pending" })).toBeVisible();
      await expect(candidateTime).toHaveText(originalTime);
      await employer.reload();
      await expect(employerInterview.getByText(reason)).toBeVisible();
    }

    await propose(1, "I have a class at the original time.");
    await employerInterview.getByRole("button", { name: "Decline request" }).click();
    await expect(employerInterview.getByRole("heading", { name: "Reschedule request declined" })).toBeVisible();
    await page.reload();
    await expect(candidateInterview.getByRole("heading", { name: "Reschedule request declined" })).toBeVisible();
    await expect(candidateTime).toHaveText(originalTime);

    await propose(2, "I am also available two days later.");
    await employerInterview.getByRole("button", { name: "Accept proposed time" }).click();
    await expect(employerInterview.getByRole("heading", { name: "Reschedule request accepted" })).toBeVisible();
    await page.reload();
    await expect(candidateInterview.getByRole("heading", { name: "Reschedule request accepted" })).toBeVisible();
    await expect(candidateTime).not.toHaveText(originalTime);
    await expect(candidateInterview.getByRole("button", { name: "Confirm attendance" })).toBeVisible();
    const change = candidateInterview.getByRole("region", { name: "Interview schedule change" });
    await expect(change).toContainText("Previous time");
    await expect(change).toContainText("New time");
    const updatedCalendar = await saveCalendar(candidateInterview.getByRole("button", { name: "Download updated calendar file (.ics)" }), "interview-updated.ics");
    const uid = originalCalendar.match(/^UID:(.+)$/m)?.[1];
    expect(uid).toBeTruthy();
    expect(updatedCalendar).toContain(`UID:${uid}\r\n`);
    expect(updatedCalendar.match(/^DTSTART:(.+)$/m)?.[1]).not.toBe(originalCalendar.match(/^DTSTART:(.+)$/m)?.[1]);
    expect(Number(updatedCalendar.match(/^SEQUENCE:(\d+)$/m)?.[1])).toBeGreaterThan(Number(originalCalendar.match(/^SEQUENCE:(\d+)$/m)?.[1]));

    await candidateInterview.getByRole("button", { name: "Decline interview" }).click();
    await page.getByRole("dialog", { name: "Decline interview?" }).getByRole("button", { name: "Decline interview" }).click();
    await expect(candidateInterview.getByText("Declined", { exact: true })).toBeVisible();
    await expect(candidateInterview.getByRole("button", { name: "Add to calendar (.ics)" })).toHaveCount(0);
    await expect(change).toContainText("Cancelled time");
    const cancellation = await saveCalendar(candidateInterview.getByRole("button", { name: "Download cancellation (.ics)" }), "interview-cancelled.ics");
    expect(cancellation).toContain(`UID:${uid}\r\n`);
    expect(cancellation).toContain("STATUS:CANCELLED\r\n");
    expect(Number(cancellation.match(/^SEQUENCE:(\d+)$/m)?.[1])).toBeGreaterThan(Number(updatedCalendar.match(/^SEQUENCE:(\d+)$/m)?.[1]));
    await employer.reload();
    await expect(employerInterview.getByText("Declined", { exact: true })).toBeVisible();

    await page.goto(`/jobseeker/browse/${jobId}`);
    await expect(page.getByRole("status")).toContainText("Shortlisted");
    await page.goto("/jobseeker/applications");
    const applicationCard = page.getByRole("article").filter({ has: page.locator(`a[href^="/jobseeker/browse/${jobId}?"]`) });
    await applicationCard.getByRole("link", { name: "View application" }).click();
    const timeline = page.getByRole("region", { name: "Application timeline" });
    await expect(timeline.getByText("Interview declined", { exact: true })).toBeVisible();
    await expect(timeline.getByText("Interview rescheduled", { exact: true })).toBeVisible();
    await expect(timeline.getByText("Application submitted", { exact: true })).toBeVisible();
  } finally {
    await employer.close();
  }
});

test("both roles see a recorded no-show and the application stays shortlisted", async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000);
  await signIn(page, "employer@jobboard.com");
  await expect(page).toHaveURL(/\/employer\/jobs$/);
  await page.goto("/employer/interviews");
  const interview = page.getByRole("article").filter({ hasText: "Interview Outcome Candidate" });
  await expect(interview.getByRole("button", { name: "Mark completed" })).toBeVisible();
  await interview.getByRole("button", { name: "Mark no-show" }).click();
  const confirmation = page.getByRole("dialog", { name: "Mark interview as a no-show?" });
  await expect(confirmation).toContainText("Interview Outcome Candidate");
  await confirmation.getByRole("button", { name: "Mark no-show" }).click();
  await expect(interview.getByText("No-show", { exact: true })).toBeVisible();
  await expect(interview.getByText(/Outcome recorded/)).toBeVisible();
  await expect(interview.getByRole("button", { name: "Mark completed" })).toHaveCount(0);
  await page.getByLabel("Filter interviews by status").selectOption("no_show");
  await expect(interview.getByText("No-show", { exact: true })).toBeVisible();

  const candidate = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
  try {
    await signIn(candidate, "interview-outcome@jobboard.test");
    await expect(candidate).toHaveURL(/\/jobseeker\/browse$/);
    await candidate.goto("/jobseeker/interviews");
    const candidateInterview = candidate.getByRole("article");
    await expect(candidateInterview.getByText("No-show", { exact: true })).toBeVisible();
    await expect(candidateInterview.getByRole("button", { name: "Add to calendar (.ics)" })).toHaveCount(0);
    expect(await candidate.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await candidate.goto("/jobseeker/applications");
    await expect(candidate.getByRole("article").getByText("Shortlisted", { exact: true })).toBeVisible();
  } finally {
    await candidate.close();
  }
});
