import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Local runs read FLAGS_SECRET from .env.local, as `next start` does, so
// tests can sign Flags Explorer overrides with the same secret. CI sets it
// in the environment.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// The suite runs against the production server (`next start`), so build
// first: `pnpm build && pnpm test:e2e`. A dedicated port keeps it from
// picking up a dev server that may already be running on 3000.
const port = Number(process.env.E2E_PORT ?? 3210);
const baseURL = `http://127.0.0.1:${port}`;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : 1,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `pnpm exec next start --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
    // `next start` is a production server, where ?variant= is off unless
    // explicitly allowed. lib/qa-override.test.ts covers the production rule.
    env: {
      ...(Object.fromEntries(
        Object.entries(process.env).filter(([, value]) => value !== undefined),
      ) as Record<string, string>),
      ALLOW_VARIANT_OVERRIDE: "true",
    },
  },
});
