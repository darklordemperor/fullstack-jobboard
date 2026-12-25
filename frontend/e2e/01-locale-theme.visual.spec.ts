import { expect, test, type Page } from "@playwright/test";

const roles = [
  ["seeker", "/jobseeker/browse", "Browse Jobs", "ค้นหางาน"],
  ["employer", "/employer/jobs", "Manage job posts", "จัดการประกาศงาน"],
  ["admin", "/admin/dashboard", "Platform dashboard", "แดชบอร์ดผู้ดูแลระบบ"],
] as const;

async function checkLayout(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  // Charts redraw shortly after a resize, so wait for the width to settle.
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(page.getByText(/Laravel API|Live Laravel|Sanctum session/)).toHaveCount(0);
  await test.info().attach(name, { body: await page.screenshot({ animations: "disabled", style: "nextjs-portal {display:none}" }), contentType: "image/png" });
}

function loadedFonts(page: Page) {
  return page.evaluate(() => [...document.fonts].filter((font) => font.status === "loaded").map((font) => font.family.replaceAll('"', "")));
}

for (const [role, path, english, thai] of roles) {
  test(`${role} language, theme and responsive layout`, async ({ page }) => {
    test.setTimeout(150000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(role + "@jobboard.com");
    await page.getByLabel("Password", { exact: true }).fill("password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(path);
    const language = page.locator('button[name="language"]');
    const picker = page.getByRole("combobox", { name: /^(Theme|ธีม)$/ });
    try {
      for (const locale of ["en", "th"]) {
        if (await language.innerText() !== locale.toUpperCase()) await language.click();
        await expect(language).toHaveText(locale.toUpperCase());
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        const heading = page.getByRole("heading", { name: locale === "en" ? english : thai, exact: true });
        await expect(heading).toBeVisible();
        await expect.poll(() => loadedFonts(page)).toContain(locale === "en" ? "Geist" : "Noto Sans Thai");
        await expect(heading).toHaveCSS("font-family", /^"?Geist"?,.*"?Noto Sans Thai"?/);
        for (const theme of ["light", "dark"]) {
          await picker.selectOption(theme);
          await expect(page.locator("html")).toHaveCSS("color-scheme", theme);
          for (const width of [1440, 768, 390]) {
            await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
            await checkLayout(page, [role, locale, theme, width].join("-"));
          }
        }
      }
      await page.reload();
      await expect(picker).toHaveValue("dark");
      await expect(language).toHaveText("TH");
      if (role === "seeker") {
        await page.setViewportSize({ width: 680, height: 900 });
        for (const [route, title] of [
          ["resumes", "คลังเรซูเม่"], ["career-profile", "ประวัติการทำงาน"],
          ["interviews", "การสัมภาษณ์ของฉัน"], ["messages", "ข้อความ"],
        ]) {
          await page.goto("/jobseeker/" + route);
          await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
          await expect(page.locator("main")).not.toContainText(/Resume library|Career profile|ALL INTERVIEWS|Awaiting confirmation|Unread only|Save to library/i);
          if (route === "messages") {
            await expect(page.getByText("ยังไม่มีข้อความ")).toBeVisible();
            const panel = page.locator("main section").first();
            for (const scheme of ["light", "dark"] as const) {
              await picker.selectOption("system");
              await page.emulateMedia({ colorScheme: scheme });
              await expect(panel).toHaveCSS("background-color", scheme === "dark" ? "rgb(22, 34, 54)" : "rgb(255, 255, 255)");
              await expect(panel).toHaveCSS("color", scheme === "dark" ? "rgb(241, 245, 249)" : "rgb(15, 23, 42)");
            }
          }
          await expect(page.locator('nav [aria-current="page"]')).toBeInViewport({ ratio: 0.95 });
          await checkLayout(page, "thai-" + route);
        }
      }
    } finally {
      if (await language.textContent() === "TH") {
        await language.click();
        await expect(language).toHaveText("EN");
      }
    }
  });
}
