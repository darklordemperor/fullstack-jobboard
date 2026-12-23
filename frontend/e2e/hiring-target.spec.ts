import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string, destination: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(destination);
}

test("the last hiring slot closes the public listing and only one competing offer can be accepted", async ({ page, browser, baseURL }) => {
  test.setTimeout(150_000);
  const title = "Platform Engineer with one opening";
  const candidates = ["hiring-target-1@jobboard.test", "hiring-target-2@jobboard.test"];
  const candidatePages = await Promise.all(candidates.map(() => browser.newPage({ baseURL })));

  try {
    await signIn(page, "employer@jobboard.com", "/employer/jobs");
    await page.goto("/employer/jobs/new");
    await page.getByLabel("Job title").fill(title);
    await page.getByLabel("Location").fill("Bangkok");
    await page.getByLabel("Category").fill("Engineering");
    await page.getByLabel("Description").fill("Build reliable platform services and help the team improve developer workflows.");
    await page.getByLabel("Hiring target").fill("1");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page).toHaveURL("/employer/jobs");

    const listing = page.getByRole("row").filter({ hasText: title });
    await expect(listing.getByText("0 / 1 hired")).toBeVisible();
    const applicantsLink = listing.getByRole("link", { name: /Applicants/ });
    const applicantsPath = await applicantsLink.getAttribute("href");
    const jobId = applicantsPath?.split("/").at(-2);
    expect(jobId).toMatch(/^\d+$/);

    await listing.getByRole("link", { name: "Edit" }).click();
    await expect(page.getByLabel("Hiring target")).toHaveValue("1");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page).toHaveURL("/employer/jobs");
    await listing.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(listing.getByText("Published", { exact: true })).toBeVisible();

    const applicationIds = await Promise.all(candidatePages.map(async (candidatePage, index) => {
      await signIn(candidatePage, candidates[index], "/jobseeker/browse");
      await candidatePage.goto(`/jobseeker/browse/${jobId}`);
      await candidatePage.getByLabel("Cover letter").fill("I would like to discuss my experience building reliable services and working with platform teams.");
      const submitted = candidatePage.waitForResponse((response) =>
        response.url().endsWith(`/job-listings/${jobId}/applications`) && response.request().method() === "POST",
      );
      await candidatePage.getByRole("button", { name: "Review application" }).click();
      await candidatePage.getByRole("button", { name: "Submit application" }).click();
      const response = await submitted;
      expect(response.status()).toBe(201);
      return (await response.json()).data.id as number;
    }));

    await applicantsLink.click();
    for (const email of candidates) {
      const applicant = page.getByRole("article").filter({ hasText: email });
      await applicant.getByRole("combobox").selectOption("shortlisted");
      await applicant.getByRole("button", { name: "Create job offer" }).click();
      await applicant.getByLabel("Offer terms").fill("Proposed start date in four weeks.");
      const sent = page.waitForResponse((response) =>
        response.request().method() === "POST" && /\/api\/v1\/employer\/applications\/\d+\/offers$/.test(new URL(response.url()).pathname),
      );
      await applicant.getByRole("button", { name: "Send job offer" }).click();
      expect((await sent).status()).toBe(201);
      await expect(applicant.getByRole("heading", { name: "Job offer awaiting response" })).toBeVisible({ timeout: 25_000 });
    }

    await Promise.all(candidatePages.map(async (candidatePage, index) => {
      await candidatePage.goto(`/jobseeker/applications/${applicationIds[index]}`);
      await candidatePage.getByRole("button", { name: "Accept offer", exact: true }).click();
      await expect(candidatePage.getByRole("dialog", { name: "Accept job offer?" })).toBeVisible();
    }));

    const bothRequestsReady = Promise.withResolvers<void>();
    let readyRequests = 0;
    await Promise.all(candidatePages.map((candidatePage, index) =>
      candidatePage.route(`**/api/v1/jobseeker/applications/${applicationIds[index]}/offers/*`, async (route) => {
        if (route.request().method() === "PATCH") {
          readyRequests += 1;
          if (readyRequests === candidatePages.length) bothRequestsReady.resolve();
          await bothRequestsReady.promise;
        }
        await route.continue();
      }),
    ));
    const statuses = await Promise.all(candidatePages.map(async (candidatePage, index) => {
      const response = candidatePage.waitForResponse((received) =>
        received.url().includes(`/jobseeker/applications/${applicationIds[index]}/offers/`) && received.request().method() === "PATCH",
      );
      await candidatePage.getByRole("dialog", { name: "Accept job offer?" }).getByRole("button", { name: "Accept offer" }).click();
      return (await response).status();
    }));
    expect([...statuses].sort()).toEqual([200, 422]);

    const hiredCandidate = candidatePages[statuses.indexOf(200)];
    const remainingCandidate = candidatePages[statuses.indexOf(422)];
    await expect(hiredCandidate.getByText("You accepted the job offer.", { exact: true })).toBeFocused();
    await expect(hiredCandidate.getByRole("heading", { name: "Job offer accepted" })).toBeVisible();
    await expect(remainingCandidate.getByRole("alert").filter({ hasText: "All openings for this job have been filled." })).toBeVisible();
    await expect(remainingCandidate.getByRole("region", { name: "Next step" })).toContainText("Hiring target reached");
    await expect(remainingCandidate.getByRole("button", { name: "Accept offer", exact: true })).toHaveCount(0);
    await expect(remainingCandidate.getByRole("button", { name: "Decline offer", exact: true })).toBeVisible();

    await page.goto("/employer/jobs");
    await expect(listing.getByText("1 / 1 hired")).toBeVisible();
    await expect(listing.getByText("Closed", { exact: true })).toBeVisible();
    await listing.getByRole("link", { name: /Applicants/ }).click();
    await expect(page).toHaveURL(`/employer/jobs/${jobId}/applicants`);
    await page.getByRole("link", { name: "Hiring report", exact: true }).click();
    await expect(page).toHaveURL(`/employer/jobs/${jobId}/hiring-report`);
    await expect(page.getByRole("heading", { name: "Hiring report" })).toBeVisible();
    const counts = page.getByRole("table");
    const hiredRow = counts.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "Hired", exact: true }) });
    await expect(hiredRow.getByRole("cell")).toHaveText("1");
    await expect(page.getByRole("region", { name: "Stage conversion" })).toContainText("50%");
    await page.getByLabel("From", { exact: true }).fill("2090-01-01");
    await page.getByRole("button", { name: "Apply dates" }).click();
    await expect(page.getByText("No applications in this date range.")).toBeVisible();
    const publicResponse = await page.goto(`/jobs/${jobId}`);
    expect(publicResponse?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Job listing unavailable" })).toBeVisible();
  } finally {
    await Promise.all(candidatePages.map((candidatePage) => candidatePage.close()));
  }
});
