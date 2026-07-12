import { existsSync } from "node:fs";
import { join } from "node:path";

export const localFixturePaths = {
  cvDocx: join(process.cwd(), "CV_Mohammad_Noor_Wahid_Sushikun.docx"),
  formDocx: join(process.cwd(), "FORMULIR DATA PELAMAR BARU 2026.docx")
};

export function missingLocalFixtureNames() {
  return Object.entries(localFixturePaths)
    .filter(([, filePath]) => !existsSync(filePath))
    .map(([name]) => name);
}
