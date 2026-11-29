import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  timeout: 30_000,
  use: {
    baseURL: "http://127.0.0.1:3101",
    headless: true,
  },
  webServer: {
    command: "npx -y pnpm@12.24.0 dev",
    url: "http://127.0.0.1:3101",
    reuseExistingServer: false,
    env: {
      PORT: "3101",
      DATABASE_URL: "postgresql://boardreceipt:local-development-only@localhost:5432/boardreceipt",
      AUTH_URL: "http://127.0.0.1:3101",
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3101",
    },
  },
});
