import { PrismaClient } from "@prisma/client";
import { join } from "node:path";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function defaultDatabaseUrl(): string {
  const cwd = process.cwd();
  const dbPath = cwd.endsWith(join("apps", "web"))
    ? join(cwd, "..", "..", "packages", "database", "prisma", "dev.db")
    : cwd.endsWith(join("packages", "database"))
      ? join(cwd, "prisma", "dev.db")
      : join(cwd, "packages", "database", "prisma", "dev.db");

  return `file:${dbPath}`;
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: process.env.DATABASE_URL?.startsWith("file:/") ? process.env.DATABASE_URL : defaultDatabaseUrl()
      }
    }
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
