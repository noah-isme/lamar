import { readFile } from "node:fs/promises";
import { extractDocxText } from "../../packages/document/src/docx-extract";

export const docxMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export async function readDocxFixture(filePath: string) {
  return readFile(filePath);
}

export async function extractDocxBufferText(buffer: Buffer) {
  return extractDocxText(new Uint8Array(buffer));
}
