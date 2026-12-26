import { expect, type Locator, type Page } from "@playwright/test";

/** Opens one of the pop-up windows of the resume page. */
export async function openForm(page: Page, button: string): Promise<Locator> {
  await page.getByRole("button", { name: button, exact: true }).first().click();
  const window = page.getByRole("dialog");
  await expect(window).toBeVisible();
  return window;
}

export async function saveForm(page: Page) {
  await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Your resume was saved.")).toBeVisible();
}

/** Replaces the skills, because repeated runs share one account. */
export async function fillSkills(page: Page, skills: string[]) {
  const window = await openForm(page, "Edit skills");
  const remove = window.getByRole("button", { name: /^Remove/ });
  while (await remove.count() > 0) await remove.first().click();
  for (const skill of skills) {
    await window.getByLabel("New skill").fill(skill);
    await window.getByLabel("New skill").press("Enter");
  }
  await saveForm(page);
}
