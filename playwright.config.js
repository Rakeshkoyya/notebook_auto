const { defineConfig } = require("@playwright/test");
require("dotenv").config();

module.exports = defineConfig({
  testDir: "./tests",
  timeout: 120_000,
  retries: 0,
  use: {
    headless: process.env.HEADLESS === "true",
    channel: "chromium",
    viewport: { width: 1280, height: 800 },
    actionTimeout: 30_000,
    navigationTimeout: 60_000,
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    // One-time auth setup — run first time or when session expires
    {
      name: "auth-setup",
      testMatch: /auth\.setup\.js/,
    },
    // Main workflow
    {
      name: "notebooklm",
      testMatch: /.*\.spec\.js/,
      dependencies: [],
      use: {
        storageState: "./auth/session.json",
      },
    },
  ],
  outputDir: "./test-results",
});
