import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string, landingPath: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(landingPath);
}

test("an employer and candidate exchange messages over the local HTTP stack", async ({ page, browser }) => {
  await signIn(page, "employer@jobboard.com", "/employer/jobs");
  await page.goto("/employer/jobs/1/applicants");
  await page.getByRole("button", { name: "Pipeline view", exact: true }).click();
  const candidateLink = page.getByRole("link", { name: "Pipeline Review Candidate", exact: true });
  await candidateLink.click();
  await expect(page).toHaveURL(/\/employer\/applications\/\d+$/);
  const applicationId = new URL(page.url()).pathname.split("/").pop();
  const message = "Would you be available for a follow-up call on Friday?";
  const send = page.waitForResponse((response) => response.url().endsWith("/messages") && response.request().method() === "POST");
  await page.getByLabel("Write a message", { exact: true }).fill(message);
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  expect((await send).status()).toBe(201);
  await expect(page.getByText(message, { exact: true })).toBeVisible();

  const candidate = await browser.newPage();
  try {
    await signIn(candidate, "pipeline-review@jobboard.test", "/jobseeker/browse");
    await candidate.goto("/jobseeker/messages");
    await candidate.getByLabel("Unread only").check();
    await candidate.getByRole("link").filter({hasText:message}).click();
    await expect(candidate.getByText(message, { exact: true })).toBeVisible();
    await candidate.getByRole("button", { name: "Mark conversation as read", exact: true }).click();
    await expect(candidate.getByRole("button", { name: "Mark conversation as read", exact: true })).toHaveCount(0);
    await candidate.goto("/jobseeker/messages");
    await candidate.getByLabel("Unread only").check();
    await expect(candidate.getByText("No unread messages.", {exact:true})).toBeVisible();
    await candidate.goto(`/jobseeker/applications/${applicationId}`);
    const reply = candidate.waitForResponse((response) => response.url().endsWith("/messages") && response.request().method() === "POST");
    await candidate.getByLabel("Write a message", { exact: true }).fill("Friday morning works for me.");
    await candidate.getByRole("button", { name: "Send message", exact: true }).click();
    expect((await reply).status()).toBe(201);
    await expect(candidate.getByRole("listitem").getByText("Friday morning works for me.", { exact: true })).toBeVisible();
    const refreshed = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith("/messages") && response.request().method() === "GET");
    await page.getByRole("button", { name: "Refresh messages", exact: true }).click();
    const refreshedResponse = await refreshed;
    expect(refreshedResponse.status()).toBe(200);
    expect((await refreshedResponse.json()).data.items).toContainEqual(expect.objectContaining({ body: "Friday morning works for me." }));
    await expect(page.getByText("Friday morning works for me.", { exact: true })).toBeVisible();
  } finally {
    await candidate.close();
  }
});
