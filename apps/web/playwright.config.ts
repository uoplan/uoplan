import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;

/** Runs against the built site: `pnpm --filter web build` first. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    // For machines that bring their own browser.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"], testIgnore: /phone/ },
    { name: "phone", use: devices["Pixel 7"], testMatch: /phone|pages/ },
  ],
  webServer: {
    command: `node e2e/serve.ts ${PORT}`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
});
