import { defineConfig } from "@playwright/test";
import {
  E2E_API_PORT,
  E2E_API_URL,
  E2E_AUTH_SECRET,
  E2E_DATABASE_URL,
  E2E_ENCRYPTION_KEY,
  E2E_WEB_PORT,
  E2E_WEB_URL,
} from "./e2e/config";

function withProcessEnv(extra: Record<string, string>): Record<string, string> {
  return {
    ...Object.fromEntries(
      Object.entries(process.env).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    ),
    ...extra,
  };
}

const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;
const channel = process.env.PLAYWRIGHT_CHANNEL ?? "chrome";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: E2E_WEB_URL,
    headless: true,
    viewport: { width: 1440, height: 960 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    ...(executablePath
      ? { launchOptions: { executablePath } }
      : { channel }),
  },
  webServer: [
    {
      command: "node --import tsx apps/api/src/server.ts",
      url: `${E2E_API_URL}/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: withProcessEnv({
        DATABASE_URL: E2E_DATABASE_URL,
        BETTER_AUTH_SECRET: E2E_AUTH_SECRET,
        BETTER_AUTH_URL: E2E_API_URL,
        WEB_ORIGINS: E2E_WEB_URL,
        HOST: "127.0.0.1",
        PORT: String(E2E_API_PORT),
        LOG_LEVEL: "warn",
        CREDENTIAL_ENCRYPTION_KEY_V1: E2E_ENCRYPTION_KEY,
        CREDENTIAL_ENCRYPTION_KEY_CURRENT: "1",
        AWS_REGION: "us-east-1",
        PLATFORM_ADMIN_USER_IDS: "",
        NODE_ENV: "test",
        AUTH_EMAIL_PASSWORD_ENABLED: "true",
      }),
    },
    {
      command: `node --import tsx scripts/generate-agent-content.ts && pnpm --filter @honingbee/web dev --host localhost --port ${E2E_WEB_PORT} --strictPort --bypass-lock`,
      url: `${E2E_WEB_URL}/auth/sign-in`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: withProcessEnv({ VITE_API_URL: E2E_API_URL }),
    },
  ],
});
