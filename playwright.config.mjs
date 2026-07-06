import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  expect: {
    timeout: 5_000,
  },
  reporter: process.env.CI ? [["line"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run dev:e2e -- --host 127.0.0.1 --port 4173",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: "desktop-chromium",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
    {
      name: "iphone-13",
      use: {
        ...devices["iPhone 13"],
      },
    },
    {
      name: "pixel-7",
      use: {
        ...devices["Pixel 7"],
      },
    },
    {
      name: "ipad-mini",
      use: {
        ...devices["iPad Mini"],
      },
    },
  ],
});
