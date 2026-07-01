import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { access, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

async function findLibreOffice() {
  const configured = process.env.LIBREOFFICE_BIN;
  if (configured) {
    return configured;
  }

  for (const candidate of ["libreoffice", "soffice"]) {
    try {
      await execFileAsync(candidate, ["--version"], {
        maxBuffer: 1024 * 1024
      });
      return candidate;
    } catch {
      // Try next binary name.
    }
  }

  return null;
}

async function cleanup(paths: string[]) {
  await Promise.all(
    paths.map(async (target) => {
      try {
        await unlink(target);
      } catch {
        // Temp cleanup best effort only.
      }
    })
  );
}

export async function exportDocxToPdf(fileName: string, content: Uint8Array) {
  const binary = await findLibreOffice();
  if (!binary) {
    throw new Error("LibreOffice headless is not installed. Install LibreOffice or set LIBREOFFICE_BIN to enable PDF export.");
  }

  const dir = path.join(tmpdir(), "lamar-pdf-export", randomUUID());
  await mkdir(dir, { recursive: true });

  const safeName = fileName.replace(/[^\w.-]/g, "_").replace(/\.docx$/i, "") || "document";
  const inputPath = path.join(dir, `${safeName}.docx`);
  const outputPath = path.join(dir, `${safeName}.pdf`);
  await writeFile(inputPath, Buffer.from(content));

  try {
    await execFileAsync(binary, ["--headless", "--convert-to", "pdf", "--outdir", dir, inputPath], {
      maxBuffer: 20 * 1024 * 1024
    });
    await access(outputPath);
    return await readFile(outputPath);
  } finally {
    await cleanup([inputPath, outputPath]);
  }
}
