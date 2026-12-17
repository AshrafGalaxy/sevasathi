import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:5173",
    channel: process.env.CI ? undefined : "chrome",
    trace: "on-first-retry",
  },
  webServer: [
    {
      command: "python ../scripts/run.py backend",
      url: "http://127.0.0.1:8000/api/health",
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        NO_PROXY: "127.0.0.1,localhost",
        no_proxy: "127.0.0.1,localhost",
        SUPABASE_URL: "",
        SUPABASE_SERVICE_ROLE_KEY: "",
        NTFY_TOPIC_URL: "",
      },
    },
    {
      command: "npm run dev -- --port 5173",
      url: "http://localhost:5173",
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        NO_PROXY: "127.0.0.1,localhost",
        no_proxy: "127.0.0.1,localhost",
        SUPABASE_URL: "",
        SUPABASE_SERVICE_ROLE_KEY: "",
        NTFY_TOPIC_URL: "",
      },
    },
  ],
});
