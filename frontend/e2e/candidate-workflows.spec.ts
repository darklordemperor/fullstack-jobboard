import {readFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, email: string, path: string) {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(path, { timeout: 45000 });
}

test.setTimeout(180000);
test("calendar export, draft recovery and deferred history filters",async({page,browserName})=>{
 await login(page,"calendar-"+browserName+"@jobboard.test","/jobseeker/browse");
 await page.getByText(/My calendar/).first().click();
 const download=page.waitForEvent("download");
 await page.getByRole("button",{name:/Download calendar/}).click();
 const ics=await download;
 expect(ics.suggestedFilename()).toMatch(/\.ics$/);
 expect(await readFile(await ics.path(),"utf8")).toContain("Calendar "+browserName);
 await page.getByText("Private bookmark notes",{exact:true}).click();
 const note=page.locator("details textarea").first();
 const value="Recover "+randomUUID();
 await note.fill(value);
 await expect(page.getByText("Draft saved",{exact:true})).toBeVisible();
 page.on("dialog",d=>void d.accept());
 await page.reload();
 await page.getByText("Private bookmark notes",{exact:true}).click();
 await expect(note).toHaveValue(value);
 await page.goto("/dashboard/notifications");
 await page.getByText("Deferred notifications",{exact:true}).click();
 await expect(page.getByText(/Example-pending/)).toBeVisible();
 await page.getByLabel("All outcomes").selectOption("failed");
 await page.getByLabel("All channels").selectOption("email");
 await page.getByLabel("Scheduled date (Bangkok)").fill("2026-12-02");
 await expect(page.getByText(/Example-failed/)).toBeVisible();
 await expect(page.getByText(/Example-pending/)).toHaveCount(0);
 await page.getByLabel("All channels").selectOption("in_app");
 await expect(page.locator("details").filter({hasText:"Deferred notifications"})).toContainText("No deferrals");
});

test("analytics download follows the selected listing",async({page,browserName})=>{
 await login(page,"report-"+browserName+"@jobboard.test","/employer/jobs");
 await page.goto("/employer/analytics");
 await page.getByLabel("Search listing titles").fill("Calendar "+browserName);
 const option=page.getByRole("option",{name:new RegExp("Calendar "+browserName+" #")});
 const id=await option.getAttribute("value");
 expect(id).toBeTruthy();
 await page.getByLabel("All listings",{exact:true}).selectOption(id!);
 await expect(page.getByText(/Remove filter/)).toBeVisible();
 const download=page.waitForEvent("download");
 await page.getByRole("button",{name:/CSV/}).click();
 const csv=await download;
 expect(csv.suggestedFilename()).toMatch(/\.csv$/);
 const data=await readFile(await csv.path(),"utf8");
 expect(data).toContain('"Filter","listing","'+id+'"');
 expect(data).toContain('"Applications","1"');
});
