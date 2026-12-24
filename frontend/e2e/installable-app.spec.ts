import { connect, createServer, type Server } from "node:net";
import { expect, test } from "@playwright/test";

const site = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001");
// Browsers allow service workers only over HTTPS or on localhost, so localhost forwards to the test site.
// The test API already trusts port 3001.
const origin = site.hostname === "localhost" ? site.origin : "http://localhost:3001";
let forward: Server | undefined;
// The smaller headless browser always refuses notifications, so this file uses the full Chromium.
test.use({ baseURL: origin, serviceWorkers: "allow", channel: "chromium" });
test.skip(({ browserName }) => browserName !== "chromium", "Only Chromium can receive a test push.");

test.beforeAll(async () => {
  if (origin === site.origin) return;
  forward = createServer((browser) => {
    const server = connect(Number(site.port), site.hostname);
    browser.on("error", () => server.destroy()).pipe(server);
    server.on("error", () => browser.destroy()).pipe(browser);
  });
  await new Promise<void>((resolve) => forward!.listen(3001, resolve));
});
test.afterAll(() => { forward?.close(); });

test("the site can be installed and shows a page while offline", async ({ page, context }) => {
  await page.goto("/jobs");
  const link = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await page.request.get(link!)).json();
  expect(manifest).toMatchObject({ name: "Job Board", display: "standalone", start_url: "/" });
  for (const { src } of manifest.icons) {
    const icon = await page.request.get(src);
    expect(icon.headers()["content-type"], src).toBe("image/png");
  }
  await page.evaluate(() => navigator.serviceWorker.ready);

  await context.setOffline(true);
  await page.goto("/jobs");
  await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("link", { name: /Try again/ }).click();
  await expect(page.getByRole("heading", { name: "You are offline" })).toHaveCount(0);
});

test("a push shows the newest notification of the signed-in person and opens it", async ({ page, context }) => {
  await context.grantPermissions(["notifications"], { origin });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("seeker@jobboard.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/jobseeker\//);
  const newest = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    return (await (await fetch("/api/v1/notifications?perPage=1", { headers: { Accept: "application/json" } })).json()).data.items[0] ?? null;
  });

  const devtools = await context.newCDPSession(page);
  const registered = new Promise<string>((resolve) => {
    devtools.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => { if (registrations[0]) resolve(registrations[0].registrationId); });
  });
  await devtools.send("ServiceWorker.enable");
  await devtools.send("ServiceWorker.deliverPushMessage", { origin, registrationId: await registered, data: "" });

  const shown = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(({ title, body, data }) => ({ title, body, url: data.url })));
  await expect.poll(shown).toEqual([newest
    ? { title: newest.title, body: newest.message, url: newest.url }
    : { title: "Job Board", body: "You have a new notification.", url: "/dashboard/notifications" }]);
});
