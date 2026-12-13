import { expect as playwrightExpect, test, type Page } from "@playwright/test";

const expect = playwrightExpect.configure({ timeout: 30_000 });

async function signIn(page: Page, email: string, landing: string) {
  await page.goto("/login");
  await page
    .getByLabel("Email", { exact: true })
    .fill(email + "@jobboard.test");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(landing);
}
function future(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(11, 0, 0, 0);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
test("shortlisted candidate reserves a slot, accepts an approved offer and completes onboarding", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(210_000);
  const candidate = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  const member = await browser.newPage({ baseURL });
  try {
    await signIn(candidate, "workflow-candidate", "/jobseeker/browse");
    await candidate.goto("/jobseeker/applications");
    await candidate.getByRole("link", { name: "View application", exact: true }).click();
    await expect(candidate).toHaveURL(/\/jobseeker\/applications\/\d+(?:\?.*)?$/);
    const id = new URL(candidate.url()).pathname.split("/").pop();
    await signIn(member, "workflow-member", "/employer/jobs");
    await member.goto("/employer/team");
    await member
      .getByRole("button", { name: "Open Workflow Owner workspace" })
      .click();
    await expect(member).toHaveURL("/employer/jobs");
    await member.goto(`/employer/applications/${id}`);
    await member.getByLabel("Option 1").fill(future(8));
    await member.getByLabel("Meeting location").fill("Meeting room 7");
    await member.getByRole("button", { name: "Publish time options" }).click();
    await expect(
      member.getByText("Times published.", { exact: true }),
    ).toBeVisible();
    await candidate.reload();
    await candidate.getByText("I can’t attend any offered time", { exact: true }).click();
    await candidate.getByLabel("First available time").fill(future(10));
    await candidate.getByRole("button", { name: "Review proposed times" }).click();
    await candidate.getByRole("button", { name: "Send to recruiting team" }).click();
    await expect(candidate.getByText("Your available times were sent to the recruiting team.")).toBeVisible();
    await member.goto("/employer/workday");
    const replies = member.getByRole("region", { name: "Messages waiting for a reply" });
    await replies.locator(`a[href="/employer/applications/${id}#application-messages"]`).click();
    const composer = member.getByLabel("Write a message");
    await composer.fill("Thank you for sharing your availability. We can offer a different time.");
    await member.getByText("Message templates", { exact: true }).click();
    await member.getByLabel("Template name").fill("Availability reply");
    await member.getByRole("button", { name: "Save or replace from current message" }).click();
    await expect(member.getByText("Message template saved.")).toBeVisible();
    await composer.fill("Unsaved test draft");
    await member.getByRole("button", { name: "Replace message with template" }).click();
    await expect(composer).toHaveValue("Thank you for sharing your availability. We can offer a different time.");
    await composer.fill("Thank you for the proposed times. We published another option for you.");
    await member.getByRole("button", { name: "Send message", exact: true }).click();
    await expect(member.getByText("Message sent.", { exact: true })).toBeVisible();

    await candidate.getByRole("button", { name: "Reserve this time" }).click();
    await expect(
      candidate.getByText("Interview reserved.", { exact: true }),
    ).toBeVisible();
    await member
      .getByLabel("Draft offer terms")
      .fill("Full-time engineer, starting next month.");
    await member.getByLabel("Draft deadline").fill(future(12));
    await member.getByRole("button", { name: "Submit for approval" }).click();
    await expect(
      member.getByText("Draft submitted.", { exact: true }),
    ).toBeVisible();
    await signIn(page, "workflow-owner", "/employer/jobs");
    await page.goto("/employer/team");
    const template = page.getByRole("region", { name: "Onboarding template" });
    await template.getByRole("group", { name: "Task 1" }).getByLabel("Title").fill("Send the orientation pack");
    await template.getByRole("button", { name: "Save template" }).click();
    await expect(template.getByRole("status")).toHaveText("Onboarding template saved.");
    await page.goto(`/employer/applications/${id}`);
    await page.getByRole("button", { name: "Approve and send" }).click();
    await expect(
      page.getByRole("heading", { name: "Job offer awaiting response" }),
    ).toBeVisible();
    await candidate.reload();
    await candidate
      .getByRole("button", { name: "Accept offer", exact: true })
      .click();
    await candidate
      .getByRole("dialog")
      .getByRole("button", { name: "Accept offer", exact: true })
      .click();
    await expect(
      candidate.getByRole("heading", { name: "Onboarding checklist" }),
    ).toBeVisible();
    await expect(candidate.getByText("Send the orientation pack")).toBeVisible();
    await candidate.getByRole("button", { name: "Mark complete" }).click();
    await expect(candidate.getByText("1 of 2 complete")).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "Mark complete" }).click();
    await expect(page.getByText("2 of 2 complete")).toBeVisible();
    await page.goto("/employer/team");
    const activity = page.getByRole("region", { name: "Recent activity in my workspace" });
    await activity.getByLabel("Activity type").selectOption("applications");
    await activity.getByRole("button", { name: "Filter activity" }).click();
    await expect(activity.getByText(/Approved a job offer/)).toBeVisible();
  } finally {
    await candidate.close();
    await member.close();
  }
});
