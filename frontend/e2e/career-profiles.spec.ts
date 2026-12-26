import { expect, test } from "@playwright/test";
import { fillSkills, openForm, saveForm } from "./resume";

test("a jobseeker shares only the reviewed career profile fields and reopens their submitted snapshot", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("career-profile@jobboard.test");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/jobseeker/browse");
  const profileLink = page.getByRole("link", { name: "Career profile", exact: true });
  await profileLink.click();
  await fillSkills(page, ["TypeScript", "Service design"]);
  await openForm(page, "Edit about me");
  await page.getByRole("textbox", { name: "Introduction" }).fill("This experience stays private.");
  await saveForm(page);
  await openForm(page, "Edit personal details");
  await page.getByLabel("Phone number").fill("081-000-0000");
  await page.getByLabel("Portfolio link").fill("https://example.com/portfolio");
  await saveForm(page);

  await page.getByRole("link", { name: "Browse jobs" }).click();
  await page.getByRole("link", { name: "View role" }).first().click();
  await expect(page).toHaveURL(/\/jobseeker\/browse\/\d+$/);
  const jobUrl = page.url();
  await page.getByLabel("Cover letter", { exact: true }).fill("I would like to bring my web development and service design experience to this position.");
  const shareSkills = page.getByRole("checkbox", { name: "Share skills" });
  await expect(shareSkills).not.toBeChecked();
  await shareSkills.check();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
  await page.goto(jobUrl);
  await expect(shareSkills).toBeChecked();

  await page.getByRole("button", { name: "Review application" }).click();
  const review = page.getByRole("region", { name: "Review your application" });
  await expect(review).toContainText("Service design");
  await expect(review).not.toContainText("This experience stays private.");
  await expect(review).not.toContainText("example.com/portfolio");
  await expect(review).not.toContainText("081-000-0000");

  const submitted = page.waitForResponse((response) => response.request().method() === "POST" && /\/job-listings\/\d+\/applications$/.test(new URL(response.url()).pathname));
  await review.getByRole("button", { name: "Submit application" }).click();
  const response = await submitted;
  expect(response.status()).toBe(201);
  const { data } = await response.json();
  await page.goto(`/jobseeker/applications/${data.id}`);
  await expect(page.getByRole("region", { name: "Shared career information" })).toContainText("Service design");
  await expect(page.getByText("This experience stays private.")).toHaveCount(0);
});

test("a jobseeker fills the resume in pop-up windows, adds a picture and prints it", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("career-profile@jobboard.test");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/jobseeker/browse");
  await page.goto("/jobseeker/career-profile");

  await page.setViewportSize({ width: 375, height: 667 });
  const company = `Bakery ${Date.now()}`;
  const form = await openForm(page, "+ Add work experience");
  await form.getByLabel("Position").fill("Baker");
  await form.getByLabel("Company or organization").fill(company);
  await form.getByLabel("Start: Month").selectOption({ index: 3 });
  await form.getByLabel("Start: Year").selectOption({ index: 4 });
  await form.getByLabel("I still work here").check();
  // The buttons stay on the screen while the fields scroll.
  await form.getByLabel("Achievements").scrollIntoViewIfNeeded();
  await expect(form.getByRole("button", { name: "Save" })).toBeInViewport();
  await saveForm(page);
  const work = page.getByRole("region", { name: "Work experience" });
  await expect(work).toContainText(company);
  await expect(page.getByRole("button", { name: "+ Add work experience" })).toBeFocused();

  await openForm(page, "Change profile picture");
  const picture = await page.screenshot({ clip: { x: 0, y: 0, width: 300, height: 200 } });
  await page.getByLabel("Upload a picture").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: picture });
  await expect(page.getByRole("button", { name: "Remove the picture" })).toBeVisible();
  await page.keyboard.press("Escape");
  const shown = page.getByRole("button", { name: "Change profile picture" }).locator("img");
  // The wide picture is cut to a square. Its size depends on the pixel density of the browser.
  await expect.poll(() => shown.evaluate((image: HTMLImageElement) => image.naturalWidth > 0 && image.naturalWidth === image.naturalHeight)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.getByRole("link", { name: "Preview and save as PDF" }).click();
  await page.getByRole("radio", { name: "ไทย" }).check();
  const paper = page.getByRole("article");
  await expect(paper).toContainText("ประสบการณ์ทำงาน");
  await expect(paper).toContainText(company);
  await page.evaluate(() => { window.print = () => { document.body.dataset.printed = document.title; }; });
  await page.getByRole("button", { name: "Save as PDF" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-printed", /เรซูเม่$/);
  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  await expect(paper).toBeVisible();
  await expect(paper).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.getByRole("button", { name: "Save as PDF" })).toBeHidden();
  await expect(page.getByRole("heading", { name: "Resume preview" })).toBeHidden();
  await page.emulateMedia({ media: null, colorScheme: null });

  await page.goto("/jobseeker/career-profile");
  await openForm(page, `Edit work experience: Baker`);
  await page.getByRole("button", { name: "Delete this entry" }).click();
  await expect(work).not.toContainText(company);
  await openForm(page, "Change profile picture");
  await page.getByRole("button", { name: "Remove the picture" }).click();
  await expect(page.getByRole("button", { name: "Remove the picture" })).toHaveCount(0);
});
