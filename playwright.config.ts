import { defineConfig, devices } from "@playwright/test";

// Runs against the PRODUCTION build (`npm run build` first), on its own port so
// it never collides with a dev server.
const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  // One retry; anything that only passes on retry is reported as "flaky", not hidden.
  retries: 1,
  reporter: [["list"]],
  timeout: 45_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testIgnore: /api\.spec\.ts/ },
  ],
  webServer: {
    command: `npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: { RESEND_API_KEY: "", GOOGLE_SHEET_WEBHOOK_URL: "" },
  },
});
