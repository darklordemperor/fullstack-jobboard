import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string, landing: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(landing);
}

test("sign-in and registration follow the dark theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/login", "/register"]) {
    await page.goto(path);
    await expect(page.getByRole("main")).toHaveCSS("background-color", "rgb(11, 18, 32)");
  }
});

test("a jobseeker shares a profile, an employer writes, and the message arrives", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const [seeker, employer, other] = await Promise.all([0, 1, 2].map(async () => (await browser.newContext({ baseURL })).newPage()));
  await signIn(seeker, "career-profile@jobboard.test", "/jobseeker/browse");
  await seeker.goto("/jobseeker/career-profile");
  await seeker.getByRole("textbox", { name: "Skills" }).fill("Glass blowing");
  await seeker.getByRole("button", { name: "Save career profile" }).click();
  await expect(seeker.getByText("Career profile saved.")).toBeVisible();
  // A repeated run starts with the choice of the previous one.
  await seeker.getByRole("radio", { name: "Private" }).check();
  await seeker.getByRole("button", { name: "Save who can see it" }).click();
  await expect(seeker.getByText("Your sharing choice was saved.")).toBeVisible();

  await signIn(employer, "employer@jobboard.com", "/employer/jobs");
  await employer.goto("/dashboard/people?search=glass");
  await expect(employer.getByText("Nobody who shares a profile matches this search.")).toBeVisible();

  await seeker.getByRole("radio", { name: "Employers only" }).check();
  await seeker.getByRole("button", { name: "Save who can see it" }).click();
  await expect(seeker.getByText("Your sharing choice was saved.")).toBeVisible();

  await employer.reload();
  await employer.getByRole("main").getByRole("listitem").getByRole("link").click();
  await expect(employer.getByText("Glass blowing")).toBeVisible();
  await expect(employer.getByText("career-profile@jobboard.test")).toHaveCount(0);
  await employer.getByLabel("Open job").selectOption({ index: 1 });
  await employer.getByLabel("Message", { exact: true }).fill("Please come and see our glass studio.");
  await employer.getByRole("button", { name: "Send message" }).click();
  await expect(employer.getByText("Your message was sent.")).toBeVisible();
  const profile = new URL(employer.url()).pathname;

  await seeker.goto("/dashboard/notifications");
  await expect(seeker.getByText(/wrote to you about a job/).first()).toBeVisible();
  await expect(seeker.getByText(/Please come and see our glass studio\./).first()).toBeVisible();

  await signIn(other, "seeker@jobboard.com", "/jobseeker/browse");
  await other.goto(profile);
  await expect(other.getByRole("heading", { name: "This profile is not shared with you." })).toBeVisible();

  await seeker.goto("/jobseeker/career-profile");
  await seeker.getByRole("radio", { name: "Private" }).check();
  await seeker.getByRole("button", { name: "Save who can see it" }).click();
  await expect(seeker.getByText("Your sharing choice was saved.")).toBeVisible();
  await employer.reload();
  await expect(employer.getByRole("heading", { name: "This profile is not shared with you." })).toBeVisible();
});
