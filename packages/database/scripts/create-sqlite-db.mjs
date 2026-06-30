import { closeSync, existsSync, mkdirSync, openSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const packageDir = dirname(dirname(fileURLToPath(import.meta.url)));
const dbPath = join(packageDir, "prisma", "dev.db");

mkdirSync(dirname(dbPath), {
  recursive: true
});

if (!existsSync(dbPath)) {
  closeSync(openSync(dbPath, "w"));
}

console.log(`SQLite database file is ready at ${dbPath}`);
