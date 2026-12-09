import { expect, test, type APIRequestContext } from "@playwright/test";

async function receivedInvitation(request: APIRequestContext, email: string, previous = "") {
  let link = "";
  await expect.poll(async () => {
    const mailpitUrl = process.env.MAILPIT_URL ?? "http://localhost:8025";
    const query = new URLSearchParams({ query: `to:${email} subject:"JobBoard recruiting team invitation"` });
    const result = await request.get(`${mailpitUrl}/view/latest.txt?${query}`);
    if (!result.ok()) return false;
    link = (await result.text()).match(/\/team-invitation#token=[a-f0-9]{64}/)?.[0] ?? "";
    return Boolean(link) && link !== previous;
  }).toBe(true);
  return link;
}

test("the newest email link survives sign-in and grants the selected recruiting access", async ({ page, browser, request }) => {
  const email = "email-invitation@jobboard.test";
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("employer@jobboard.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/employer/jobs");
  await page.getByRole("link", { name: "Recruiting team", exact: true }).click();
  await page.getByLabel("Recruiter email").fill(email);
  await page.getByRole("checkbox", { name: "Manage listings", exact: true }).uncheck();
  await page.getByRole("button", { name: "Invite recruiter", exact: true }).click();
  await expect(page.getByText(/Invitation created/)).toBeVisible();
  const original = await receivedInvitation(request, email);
  const member = page.getByRole("article").filter({ hasText: email });
  await expect(member.getByText("Expires")).toBeVisible();
  await member.getByRole("button", { name: "Resend invitation" }).click();
  await expect(page.getByText("New invitation email queued.", { exact: true })).toBeVisible();
  const current = await receivedInvitation(request, email, original);

  const recruiter = await browser.newContext();
  try {
    const recipient = await recruiter.newPage();
    await recipient.goto(new URL(original, page.url()).href);
    await recipient.getByRole("link", { name: "Sign in", exact: true }).click();
    await expect(recipient).toHaveURL(/\/login\?next=%2Fteam-invitation$/);
    await recipient.getByLabel("Email", { exact: true }).fill(email);
    await recipient.getByLabel("Password", { exact: true }).fill("password");
    await recipient.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(recipient).toHaveURL(/\/team-invitation$/);
    await recipient.getByRole("button", { name: "Accept invitation", exact: true }).click();
    await expect(recipient.getByRole("main").getByRole("alert")).toContainText("This invitation is unavailable");

    await recipient.goto(new URL(current, page.url()).href);
    await recipient.getByRole("button", { name: "Accept invitation", exact: true }).click();
    await expect(recipient.getByRole("status")).toHaveText("Invitation accepted.");
    await recipient.getByRole("link", { name: "Open recruiting team" }).click();
    await expect(recipient.getByRole("button", { name: /^Open (?!my workspace).+ workspace$/ })).toHaveCount(1);
    await expect(recipient.getByRole("region", { name: "Workspaces" }).getByText("Applications", { exact: true })).toBeVisible();
  } finally {
    await recruiter.close();
  }
});
