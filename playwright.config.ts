import { defineConfig } from "@playwright/test";
import { join } from "node:path";
import { loadRootEnvFile, selectedE2eAiProvider } from "./e2e/support/env";

loadRootEnvFile();

const e2eDatabasePath = join(process.cwd(), "packages", "database", "prisma", "e2e.db");
const e2eDatabaseUrl = `file:${e2eDatabasePath}`;
const e2eAiProvider = selectedE2eAiProvider();

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  timeout: 120_000,
  preserveOutput: "always",
  expect: {
    timeout: 10_000
  },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3199",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure"
  },
  webServer: {
    command: "pnpm --filter @lamar/web dev --hostname 127.0.0.1 --port 3199",
    url: "http://127.0.0.1:3199",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      AI_PROVIDER: e2eAiProvider,
      DATABASE_URL: e2eDatabaseUrl,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? "",
      GEMINI_MODEL: process.env.GEMINI_MODEL ?? "",
      LAMAR_DOCX_PYTHON: process.env.LAMAR_DOCX_PYTHON ?? ".venv-docx/bin/python"
    }
  }
});
