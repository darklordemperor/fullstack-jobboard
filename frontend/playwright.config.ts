import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}{ext}",
  updateSnapshots: "none",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001",
    ...devices["Desktop Chrome"],
    // Requests that a service worker answers skip page.route. Only the app test needs one.
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      testMatch: process.env.FULL_BROWSER_SUITE === "1" ? "**/*.spec.ts" : ["**/continuous-hire.spec.ts", "**/candidate-workflows.spec.ts", "**/batch-f.spec.ts"],
      testIgnore: "**/*.visual.spec.ts",
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      testMatch: process.env.FULL_BROWSER_SUITE === "1" ? "**/*.spec.ts" : ["**/continuous-hire.spec.ts", "**/candidate-workflows.spec.ts", "**/batch-f.spec.ts"],
      testIgnore: "**/*.visual.spec.ts",
      use: { ...devices["Desktop Safari"] },
    },
  ],
});
