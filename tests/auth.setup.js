/**
 * Auth setup — run once to save your Google login session.
 *
 * Usage:  npx playwright test --project=auth-setup
 *
 * Launches a real Chromium profile so Google doesn't block sign-in.
 * Log in manually, then press "Resume" in the Playwright Inspector.
 */
const { test: setup, chromium } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const AUTH_DIR = path.resolve("./auth");
const SESSION_FILE = path.join(AUTH_DIR, "session.json");
const USER_DATA_DIR = path.join(AUTH_DIR, "chrome-profile");

setup("authenticate with Google", async () => {
  if (!fs.existsSync(AUTH_DIR)) {
    fs.mkdirSync(AUTH_DIR, { recursive: true });
  }

  // Launch a persistent context with a real user-data dir.
  // This avoids Google's "browser not secure" block.
  const context = await chromium.launchPersistentContext(USER_DATA_DIR, {
    headless: false,
    channel: "chromium",
    args: [
      "--disable-blink-features=AutomationControlled",
    ],
    viewport: { width: 1280, height: 800 },
  });

  const page = context.pages()[0] || (await context.newPage());

  await page.goto(process.env.NOTEBOOKLM_URL || "https://notebooklm.google.com/");

  // Pause here — log in manually in the browser window that opens.
  // Once you're on the NotebookLM home page, press "Resume" in the inspector.
  await page.pause();

  // Save authenticated session state
  await context.storageState({ path: SESSION_FILE });
  await context.close();
});
