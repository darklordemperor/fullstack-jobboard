import { expect as baseExpect, test, type Page } from "@playwright/test";
import type { components } from "../src/infrastructure/http/generated/openapi";

const expect = baseExpect.configure({ timeout: 25_000 });

async function signIn(page: Page, email: string, destination: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  const login = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/v1/auth/login");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  expect((await login).ok()).toBe(true);
  await expect(page).toHaveURL(new RegExp(`${destination}$`));
}

test("candidate sees an offer expire while its confirmation is open", async ({ page }) => {
  await signIn(page, "workflow-candidate@jobboard.test", "/jobseeker/browse");
  await page.goto("/jobseeker/applications");
  const application = page.getByRole("article").filter({ hasText: "Workflow test vacancy" });
  const detailsLink = application.getByRole("link", { name: "View application" });
  const applicationPath = await detailsLink.getAttribute("href");
  const applicationId = applicationPath?.match(/\/applications\/(\d+)/)?.[1];
  expect(applicationId).toBeTruthy();

  const now = new Date();
  const deadline = new Date(now.getTime() + 60 * 60 * 1000);
  const offer: NonNullable<components["schemas"]["JobApplication"]["offer"]> = {
    id: "a".repeat(32),
    terms: "Offer with a short response deadline.",
    status: "pending",
    sentAt: now.toISOString(),
    resolvedAt: null,
    expiresAt: deadline.toISOString(),
  };
  let expired = false;
  await page.route(`**/api/v1/job-applications/${applicationId}*`, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.data.application.offer = expired ? { ...offer, status: "expired", resolvedAt: offer.expiresAt } : offer;
    await route.fulfill({ response, json: body });
  });
  await page.route(`**/api/v1/jobseeker/applications/${applicationId}/offers/${offer.id}`, async (route) => {
    expect(route.request().method()).toBe("PATCH");
    expect(route.request().postDataJSON()).toEqual({ decision: "accept" });
    expired = true;
    await route.fulfill({ status: 422, json: { message: "This job offer has expired.", errors: { offer: ["This job offer has expired."] } } });
  });
  await page.clock.install({ time: now });
  await detailsLink.click();
  await page.getByRole("button", { name: "Accept offer", exact: true }).click();
  const confirmation = page.getByRole("dialog", { name: "Accept job offer?" });
  await expect(confirmation).toBeVisible();

  await page.clock.fastForward(deadline.getTime() - now.getTime());
  await expect(page.getByText("Job offer expired", { exact: true })).toBeVisible();
  await confirmation.getByRole("button", { name: "Accept offer" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "This job offer has expired." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Job offer expired", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Accept|Decline) offer$/ })).toHaveCount(0);
});

test("employer and candidate manage offer withdrawal and revision history", async ({ page, browser, baseURL }) => {
  test.setTimeout(150_000);
  await signIn(page, "seeker@jobboard.com", "/jobseeker/browse");
  await page.getByRole("link", { name: "View role" }).nth(1).click();
  await expect(page).toHaveURL(/\/jobseeker\/browse\/\d+$/);
  const title = await page.getByRole("heading", { level: 1 }).innerText();
  const jobId = new URL(page.url()).pathname.split("/").pop();
  await page.getByLabel("Cover letter").fill("I would like to discuss this role in more detail and can share examples of my previous work with the hiring team.");
  const submission = page.waitForResponse((response) => response.url().endsWith(`/job-listings/${jobId}/applications`) && response.request().method() === "POST");
  await page.getByRole("button", { name: "Review application" }).click();
  await page.getByRole("button", { name: "Submit application" }).click();
  const response = await submission;
  expect(response.status()).toBe(201);
  await expect(page.getByText("Application submitted", { exact: true })).toBeFocused();
  const { data: { id: applicationId } } = await response.json();
  const offerPath = `/jobseeker/applications/${applicationId}`;
  const employerPath = `/employer/applications/${applicationId}`;

  const employer = await browser.newPage({ baseURL });
  try {
    await signIn(employer, "employer@jobboard.com", "/employer/jobs");
    await employer.getByRole("button", { name: /^Notifications/ }).click();
    const newApplicationNotice = employer.getByRole("listitem").filter({ hasText: "New candidate application" });
    await newApplicationNotice.getByRole("link", { name: "View details" }).and(employer.locator(`a[href="${employerPath}"]`)).click();
    await expect(employer).toHaveURL((url) => url.pathname === employerPath);
    await expect(employer.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    await employer.goto(`/employer/jobs/${jobId}/applicants`);
    const applicant = employer.getByRole("article").filter({ hasText: "seeker@jobboard.com" });
    const nextStatus = applicant.getByRole("combobox");
    await nextStatus.selectOption("shortlisted");
    await expect(applicant.getByText("Shortlisted", { exact: true })).toBeVisible({ timeout: 25_000 });
    await expect(nextStatus.getByRole("option", { name: "Hired" })).toHaveCount(0);

    const sendOffer = async (terms: string) => {
      await applicant.getByRole("button", { name: "Create job offer" }).click();
      await applicant.getByLabel("Offer terms").fill(terms);
      await expect(applicant.getByLabel("Response deadline", { exact: true })).toHaveValue(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
      const sent = employer.waitForResponse((offer) =>
        offer.request().method() === "POST" && new URL(offer.url()).pathname === `/api/v1/employer/applications/${applicationId}/offers`,
      );
      await applicant.getByRole("button", { name: "Send job offer" }).click();
      expect((await sent).status()).toBe(201);
      await expect(applicant.getByRole("heading", { name: "Job offer awaiting response" })).toBeVisible({ timeout: 25_000 });
    };

    await sendOffer("Initial offer. Proposed start date in four weeks.");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: /^Notifications/ }).click();
    const offerNotice = page.getByRole("listitem").filter({ hasText: "Job offer received" });
    const offerLink = offerNotice.getByRole("link", { name: "View details" }).and(page.locator(`a[href="${offerPath}"]`));
    await expect(offerLink).toBeVisible();
    const dropdown = await page.getByRole("dialog", { name: "Notification center" }).boundingBox();
    expect(dropdown?.x).toBeGreaterThanOrEqual(0);
    await offerLink.click();
    await expect(page).toHaveURL((url) => url.pathname === offerPath);
    await expect(page.getByRole("region", { name: "Next step" })).toContainText("Review and respond to the offer");

    const signedOut = await browser.newPage({ baseURL });
    try {
      await signedOut.goto(offerPath);
      await expect(signedOut).toHaveURL((url) => url.pathname === "/login" && url.searchParams.get("next") === offerPath);
      await signedOut.getByLabel("Email", { exact: true }).fill("seeker@jobboard.com");
      await signedOut.getByLabel("Password", { exact: true }).fill("password");
      await signedOut.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(signedOut).toHaveURL((url) => url.pathname === offerPath);
      await expect(signedOut.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    } finally {
      await signedOut.close();
    }
    await page.goto("/jobseeker/applications");
    const application = page.getByRole("article").filter({ has: page.getByRole("link", { name: title, exact: true }) });
    await expect(application.getByText("Initial offer. Proposed start date in four weeks.")).toBeVisible();
    await expect(application.getByText(/Response deadline/)).toBeVisible();
    await application.getByRole("link", { name: "View application" }).click();
    await expect(page).toHaveURL(/\/jobseeker\/applications\/\d+$/);
    const candidateTimeline = page.getByRole("region", { name: "Application timeline" });
    await expect(candidateTimeline.getByText("Job offer sent", { exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "Next step" })).toContainText("Candidate · Review and respond to the offer");
    await page.getByRole("button", { name: "Decline offer" }).click();
    await page.getByRole("dialog", { name: "Decline job offer?" }).getByRole("button", { name: "Decline offer" }).click();
    await expect(candidateTimeline.getByText("Job offer declined", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Back to my applications" }).click();
    await expect(application.getByRole("heading", { name: "Job offer declined" })).toBeVisible();
    await expect(application.getByText("Shortlisted", { exact: true })).toBeVisible();

    await employer.reload();
    await expect(applicant.getByRole("heading", { name: "Job offer declined" })).toBeVisible();
    await sendOffer("Second offer to withdraw.");
    await page.goto(offerPath);
    await expect(page.getByText("Second offer to withdraw.", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Accept offer", exact: true }).click();
    const staleOfferDialog = page.getByRole("dialog", { name: "Accept job offer?" });
    await expect(staleOfferDialog).toBeVisible();

    await applicant.getByRole("button", { name: "Withdraw offer" }).click();
    await employer.getByRole("dialog", { name: "Withdraw this job offer?" }).getByRole("button", { name: "Withdraw offer" }).click();
    await expect(applicant.getByRole("heading", { name: "Job offer withdrawn" })).toBeVisible();
    await expect(applicant.getByText("Shortlisted", { exact: true })).toBeVisible();

    await staleOfferDialog.getByRole("button", { name: "Accept offer" }).click();
    const offerError = page.getByRole("alert").filter({ hasText: "This job offer is no longer awaiting a response." });
    await expect(offerError).toBeVisible();
    await expect(page.getByRole("heading", { name: "Job offer withdrawn" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^(Accept|Decline) offer$/ })).toHaveCount(0);
    await page.getByRole("link", { name: "Back to my applications" }).click();
    await expect(application.getByRole("heading", { name: "Job offer withdrawn" })).toBeVisible();
    await expect(application.getByRole("button", { name: "Accept offer" })).toHaveCount(0);

    await sendOffer("Revised offer. Proposed start date in six weeks.");
    await page.goto("/jobseeker/applications");
    await expect(application.getByText("Revised offer. Proposed start date in six weeks.")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    const acceptOffer = application.getByRole("button", { name: "Accept offer" });
    await acceptOffer.press("Enter");
    const acceptDialog = page.getByRole("dialog", { name: "Accept job offer?" });
    await expect(acceptDialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(acceptDialog.getByRole("button", { name: "Accept offer" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByText("You accepted the job offer.", { exact: true })).toBeFocused();
    await expect(application.getByRole("heading", { name: "Job offer accepted" })).toBeVisible();
    await expect(application.getByText("Hired", { exact: true })).toBeVisible();

    await employer.reload();
    await expect(applicant.getByRole("heading", { name: "Job offer accepted" })).toBeVisible();
    await expect(applicant.getByText("Hired", { exact: true })).toBeVisible();

    await applicant.getByRole("button", { name: "View offer history" }).click();
    const employerHistory = applicant.getByRole("region", { name: "Offer history" });
    await expect(employerHistory.getByRole("heading", { name: "Job offer withdrawn" })).toBeVisible();
    await expect(employerHistory.getByText("Second offer to withdraw.")).toBeVisible();
    await application.getByRole("button", { name: "View offer history" }).click();
    const candidateHistory = application.getByRole("region", { name: "Offer history" });
    await expect(candidateHistory.getByRole("heading", { name: "Job offer declined" })).toBeVisible();
    await expect(candidateHistory.getByText("Initial offer. Proposed start date in four weeks.")).toBeVisible();
    await applicant.getByRole("link", { name: "View application" }).click();
    await expect(employer).toHaveURL(/\/employer\/applications\/\d+$/);
    const employerTimeline = employer.getByRole("region", { name: "Application timeline" });
    await expect(employerTimeline.getByText("Job offer accepted", { exact: true })).toBeVisible();
    await expect(employerTimeline.getByText("Applicant shortlisted", { exact: true })).toBeVisible();
    await expect(employer.getByRole("region", { name: "Next step" })).toContainText("Hiring complete");
  } finally {
    await employer.close();
  }
});
