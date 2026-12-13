import { expect, test } from "@playwright/test";

test("Thai follows a candidate from public search to submission and across browser sessions", async ({ page, browser }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/jobs");
  const thai = page.getByRole("button", { name: "ไทย", exact: true });
  const english = page.getByRole("button", { name: "English", exact: true });
  await expect(page.getByRole("heading", { name: "Browse jobs" })).toBeVisible();
  await thai.click();
  await expect(thai).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "ค้นหางาน", exact: true })).toBeVisible();
  await page.getByText("แสดงตัวกรอง", { exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "ค้นหางาน" })).toBeVisible();
  await page.getByRole("link", { name: "ดูรายละเอียด", exact: true }).first().click();
  await expect(page).toHaveURL(/\/jobs\/\d+\?source=search$/);
  await expect(page.getByRole("heading", { name: "เกี่ยวกับตำแหน่งนี้" })).toBeVisible();
  await expect(page.locator("dl div").filter({ hasText: "วันที่ลงประกาศ" }).locator("dd")).toHaveText(/[ก-๙]/);
  await page.reload();
  await expect(thai).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "สมัครเลย", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("อีเมล", { exact: true }).fill("thai-language@jobboard.test");
  await page.getByLabel("รหัสผ่าน", { exact: true }).fill("password");
  await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();
  await expect(page).toHaveURL(/\/jobseeker\/browse\/\d+\?source=search$/);
  await expect(thai).toHaveAttribute("aria-pressed", "true");
  const letter = page.getByLabel("จดหมายสมัครงาน", { exact: true });
  await letter.fill("สั้นไป");
  await page.getByRole("button", { name: "ตรวจทานใบสมัคร", exact: true }).click();
  await expect(page.getByText("จดหมายสมัครงานต้องมีอย่างน้อย 50 ตัวอักษร", { exact: true })).toBeVisible();
  await english.click();
  await expect(page.getByLabel("Cover letter", { exact: true })).toHaveValue("สั้นไป");
  await expect(page.getByText("Cover letter must contain at least 50 characters.", { exact: true })).toBeVisible();
  await thai.click();
  await letter.fill("สวัสดีค่ะ ดิฉันสนใจสมัครงานตำแหน่งนี้และมีประสบการณ์พัฒนาเว็บแอปพลิเคชันให้ทีมลูกค้ามาหลายปี");
  await page.getByRole("button", { name: "ตรวจทานใบสมัคร", exact: true }).click();
  const review = page.getByRole("region", { name: "ตรวจทานใบสมัคร" });
  await expect(review).toBeVisible();
  await review.getByRole("button", { name: "ส่งใบสมัคร", exact: true }).click();
  await expect(page.getByText("ส่งใบสมัครแล้ว", { exact: true })).toBeVisible();

  const fresh = await browser.newPage();
  try {
    await fresh.goto("/login");
    await fresh.getByLabel("Email", { exact: true }).fill("thai-language@jobboard.test");
    await fresh.getByLabel("Password", { exact: true }).fill("password");
    await fresh.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(fresh).toHaveURL("/jobseeker/browse");
    await expect(fresh.getByRole("button", { name: "ไทย", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(fresh.locator("html")).toHaveAttribute("lang", "th");
  } finally {
    await fresh.close();
  }
});
