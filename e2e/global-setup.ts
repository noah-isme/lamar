import { closeSync, existsSync, mkdirSync, openSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { loadRootEnvFile, selectedE2eAiProvider } from "./support/env";

const rootDir = dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
const prismaDir = join(rootDir, "packages", "database", "prisma");
const dbPath = join(prismaDir, "e2e.db");

export default async function globalSetup() {
  loadRootEnvFile(rootDir);

  mkdirSync(prismaDir, {
    recursive: true
  });

  for (const suffix of ["", "-journal", "-shm", "-wal"]) {
    const target = `${dbPath}${suffix}`;
    if (existsSync(target)) {
      rmSync(target, {
        force: true
      });
    }
  }

  closeSync(openSync(dbPath, "w"));

  execFileSync("pnpm", ["prisma:deploy"], {
    cwd: rootDir,
    stdio: "inherit",
    env: {
      ...process.env,
      AI_PROVIDER: selectedE2eAiProvider(),
      DATABASE_URL: `file:${dbPath}`
    }
  });
}
