import { createHmac } from "node:crypto";
import { expect as baseExpect, test, type Page } from "@playwright/test";

const expect = baseExpect.configure({ timeout: 25_000 });

/** Works like an authenticator app (RFC 6238). */
function authenticatorCode(key: string, step: number): string {
  const bits = [...key].map((letter) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(letter).toString(2).padStart(5, "0")).join("");
  const secret = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = createHmac("sha1", secret).update(counter).digest();
  return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

async function enterPassword(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("an employer turns on two-factor sign-in, signs in with a code and turns it off with a recovery code", async ({ page }) => {
  test.setTimeout(120_000);
  const email = `two-factor-${Date.now()}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Name", { exact: true }).fill("Two-factor Owner");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("combobox", { name: /^Account role/ }).selectOption("employer");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByLabel("Confirm password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(/\/employer/);

  await page.getByRole("button", { name: "Account settings" }).click();
  const settings = page.getByRole("region", { name: "Two-factor sign-in" });
  await settings.getByLabel("Password for two-factor sign-in").fill("password");
  await settings.getByRole("button", { name: "Set up two-factor sign-in" }).click();
  const key = (await settings.getByTestId("two-factor-key").innerText()).replace(/\s/g, "");
  const step = Math.floor(Date.now() / 30_000);
  await settings.getByLabel("Code from your authenticator app").fill(authenticatorCode(key, step));
  await settings.getByRole("button", { name: "Turn on" }).click();
  await expect(settings.getByRole("listitem")).toHaveCount(8);
  const recoveryCode = await settings.getByRole("listitem").first().innerText();

  // A new visitor has the password only.
  await page.context().clearCookies();
  await enterPassword(page, email);
  const code = page.getByLabel("Authenticator or recovery code");
  await expect(code).toBeFocused();
  await code.fill("000000");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("That code is not valid. Wait for a new code and try again.")).toBeVisible();
  // The setup code is spent. The next one is already accepted.
  await code.fill(authenticatorCode(key, step + 1));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/employer/);

  await page.getByRole("button", { name: "Account settings" }).click();
  await expect(settings.getByText("Recovery codes left: 8")).toBeVisible();
  await settings.getByLabel("Password for two-factor sign-in").fill("password");
  await settings.getByLabel("Authenticator or recovery code").fill(recoveryCode);
  await settings.getByRole("button", { name: "Turn off" }).click();
  await expect(settings.getByRole("button", { name: "Set up two-factor sign-in" })).toBeVisible();
});
