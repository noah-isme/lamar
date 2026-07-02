import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createTemplateDocument, prisma } from "@lamar/database";
import { extractDocxText } from "@lamar/document";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET as GET_BY_ID, PATCH } from "./[id]/route";
import { POST as PLACEHOLDER_DETECT } from "./placeholders/detect/route";
import { POST as PLACEHOLDER_FILL } from "./placeholders/fill/route";
import { GET as LIST } from "./route";
import { POST as SMART_DETECT } from "./smart-detect/route";
import { POST as SMART_FILL } from "./smart-fill/route";

const smartDocxMocks = vi.hoisted(() => ({
  analyzeSmartDocxBytes: vi.fn(),
  fillSmartDocx: vi.fn(),
  fillSmartDocxBytes: vi.fn()
}));

vi.mock("@/lib/server/smart-docx", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/smart-docx")>();
  return {
    ...actual,
    analyzeSmartDocxBytes: smartDocxMocks.analyzeSmartDocxBytes,
    fillSmartDocx: smartDocxMocks.fillSmartDocx,
    fillSmartDocxBytes: smartDocxMocks.fillSmartDocxBytes
  };
});

const testToken = `template-vitest-${Date.now()}`;
const dbPath = join(process.cwd(), "packages", "database", "prisma", "dev.db");
const migrationsPath = join(process.cwd(), "packages", "database", "prisma", "migrations");
const docxMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

async function columnExists(tableName: string, columnName: string) {
  const columns = await prisma.$queryRawUnsafe<Array<{ name: string }>>(`PRAGMA table_info("${tableName}")`);
  return columns.some((column) => column.name === columnName);
}

async function ensureSchema() {
  mkdirSync(dirname(dbPath), {
    recursive: true
  });

  if (!existsSync(dbPath)) {
    closeSync(openSync(dbPath, "w"));
  }

  const migrations = readdirSync(migrationsPath).sort();

  for (const migration of migrations) {
    const migrationFile = join(migrationsPath, migration, "migration.sql");
    const sql = readFileSync(migrationFile, "utf8")
      .replaceAll("CREATE TABLE", "CREATE TABLE IF NOT EXISTS")
      .replaceAll("CREATE UNIQUE INDEX", "CREATE UNIQUE INDEX IF NOT EXISTS");

    for (const statement of sql.split(";")) {
      const trimmed = statement.trim();

      if (!trimmed) {
        continue;
      }

      if (trimmed.includes('ALTER TABLE "TemplateDocument" ADD COLUMN "archivedAt"') && (await columnExists("TemplateDocument", "archivedAt"))) {
        continue;
      }

      await prisma.$executeRawUnsafe(trimmed);
    }
  }
}

function routeContext(id: string) {
  return {
    params: Promise.resolve({
      id
    })
  };
}

function jsonRequest(url: string, method: string, body: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
}

const crcTable = Array.from({ length: 256 }, (_, index) => {
  let crc = index;
  for (let bit = 0; bit < 8; bit += 1) {
    crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return crc >>> 0;
});

function crc32(input: Buffer) {
  let crc = 0xffffffff;
  for (const byte of input) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function zipStore(files: Array<{ name: string; content: string }>) {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const name = Buffer.from(file.name);
    const content = Buffer.from(file.content);
    const checksum = crc32(content);
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(content.length, 18);
    localHeader.writeUInt32LE(content.length, 22);
    localHeader.writeUInt16LE(name.length, 26);
    localHeader.writeUInt16LE(0, 28);
    localParts.push(localHeader, name, content);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(content.length, 20);
    centralHeader.writeUInt32LE(content.length, 24);
    centralHeader.writeUInt16LE(name.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    centralParts.push(centralHeader, name);

    offset += localHeader.length + name.length + content.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return new Uint8Array(Buffer.concat([...localParts, centralDirectory, end]));
}

function docxBytes(text: string) {
  return zipStore([
    {
      name: "[Content_Types].xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="${docxMime}.main+xml"/>
</Types>`
    },
    {
      name: "_rels/.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
    },
    {
      name: "word/document.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>${text}</w:t></w:r></w:p>
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`
    }
  ]);
}

function docxFile(fileName: string, text: string) {
  const bytes = docxBytes(text);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new File([buffer], fileName, {
    type: docxMime
  });
}

function formPost(url: string, formData: FormData) {
  return new Request(`http://localhost${url}`, {
    method: "POST",
    body: formData
  });
}

describe("template APIs", () => {
  beforeAll(async () => {
    await ensureSchema();
    await prisma.profile.upsert({
      where: {
        id: "local-profile"
      },
      create: {
        id: "local-profile",
        fullName: `${testToken} Full Name`
      },
      update: {
        fullName: `${testToken} Full Name`
      }
    });
  });

  beforeEach(() => {
    smartDocxMocks.analyzeSmartDocxBytes.mockReset();
    smartDocxMocks.fillSmartDocx.mockReset();
    smartDocxMocks.fillSmartDocxBytes.mockReset();
  });

  afterAll(async () => {
    await prisma.templateDocument.deleteMany({
      where: {
        fileName: {
          contains: testToken
        }
      }
    });
    await prisma.$disconnect();
  });

  it("lists, patches, and archives template sessions", async () => {
    const created = await createTemplateDocument({
      fileName: `${testToken}-session.docx`,
      mode: "placeholder",
      originalDocx: docxBytes("Hello {{full_name}}"),
      placeholders: ["full_name"],
      mappings: {}
    });

    const listResponse = await LIST();
    const listed = (await listResponse.json()) as Array<{ id: string }>;
    expect(listed.some((item) => item.id === created.id)).toBe(true);

    const patchResponse = await PATCH(
      jsonRequest(`/api/templates/${created.id}`, "PATCH", {
        placeholders: ["full_name"],
        mappings: {
          full_name: `${testToken} Patched Name`
        }
      }),
      routeContext(created.id)
    );
    const patched = await patchResponse.json();
    expect(patchResponse.status).toBe(200);
    expect(patched.mappings.full_name).toBe(`${testToken} Patched Name`);

    const archiveResponse = await DELETE(new Request(`http://localhost/api/templates/${created.id}`, { method: "DELETE" }), routeContext(created.id));
    expect(archiveResponse.status).toBe(200);
    expect(await archiveResponse.json()).toEqual({
      ok: true,
      archived: true
    });

    const finalListResponse = await LIST();
    const finalListed = (await finalListResponse.json()) as Array<{ id: string }>;
    expect(finalListed.some((item) => item.id === created.id)).toBe(false);

    const getArchivedResponse = await GET_BY_ID(new Request(`http://localhost/api/templates/${created.id}`), routeContext(created.id));
    expect(getArchivedResponse.status).toBe(404);
  });

  it("persists smart detection sessions and fills from templateId", async () => {
    smartDocxMocks.analyzeSmartDocxBytes.mockResolvedValueOnce({
      blocks: [],
      candidates: [
        {
          id: `${testToken}-smart-field`,
          labelText: "Nama lengkap",
          normalizedLabel: "nama lengkap",
          category: "fullName",
          answerTarget: {
            location: {
              blockType: "table",
              blockIndex: 0,
              rowIndex: 0,
              cellIndex: 1
            },
            mode: "replace"
          },
          detectionStrategy: "same_row_next_empty_cell",
          confidence: "high",
          isSensitive: false
        },
        {
          id: `${testToken}-sensitive-field`,
          labelText: "No KTP",
          normalizedLabel: "no ktp",
          category: "idNumber",
          answerTarget: {
            location: {
              blockType: "table",
              blockIndex: 0,
              rowIndex: 1,
              cellIndex: 1
            },
            mode: "replace"
          },
          detectionStrategy: "same_row_next_empty_cell",
          confidence: "low",
          isSensitive: true
        }
      ]
    });
    smartDocxMocks.fillSmartDocxBytes.mockResolvedValueOnce({
      filledCount: 1,
      content: Buffer.from(`${testToken} filled smart docx`)
    });

    const detectForm = new FormData();
    detectForm.append("file", new File([new Uint8Array([1, 2, 3])], `${testToken}-smart.docx`, { type: docxMime }));

    const detectResponse = await SMART_DETECT(formPost("/api/templates/smart-detect", detectForm));
    const detected = await detectResponse.json();

    expect(detectResponse.status).toBe(200);
    expect(detected.templateId).toEqual(expect.any(String));
    expect(detected.candidates[0].suggestedAnswer).toBe(`${testToken} Full Name`);

    const persisted = await prisma.templateDocument.findUniqueOrThrow({
      where: {
        id: detected.templateId
      }
    });
    expect(JSON.parse(persisted.detectedFieldsJson ?? "[]")).toHaveLength(2);

    const mappings = [
      {
        id: `${testToken}-smart-field`,
        answer: `${testToken} Full Name`,
        approved: true,
        skipped: false,
        answerTarget: detected.candidates[0].answerTarget
      },
      {
        id: `${testToken}-sensitive-field`,
        answer: `${testToken} sensitive unapproved answer`,
        approved: false,
        skipped: false,
        answerTarget: detected.candidates[1].answerTarget
      }
    ];
    const fillForm = new FormData();
    fillForm.append("templateId", detected.templateId);
    fillForm.append("mappings", JSON.stringify(mappings));

    const fillResponse = await SMART_FILL(formPost("/api/templates/smart-fill", fillForm));

    expect(fillResponse.status).toBe(200);
    expect(fillResponse.headers.get("X-Lamar-Filled-Count")).toBe("1");
    const workerMappings = smartDocxMocks.fillSmartDocxBytes.mock.calls[0]?.[2];
    expect(workerMappings).toHaveLength(1);
    expect(workerMappings[0]).toMatchObject({
      id: `${testToken}-smart-field`,
      approved: true
    });
    expect(smartDocxMocks.fillSmartDocxBytes).toHaveBeenCalledWith(
      `${testToken}-smart.docx`,
      expect.any(Uint8Array),
      expect.arrayContaining([
        expect.objectContaining({
          id: `${testToken}-smart-field`,
          approved: true
        })
      ])
    );

    const updated = await prisma.templateDocument.findUniqueOrThrow({
      where: {
        id: detected.templateId
      }
    });
    const updatedMappings = JSON.parse(updated.mappingsJson ?? "[]");
    expect(updatedMappings).toHaveLength(2);
    expect(updatedMappings[0].approved).toBe(true);
    expect(updatedMappings[1]).toMatchObject({
      id: `${testToken}-sensitive-field`,
      approved: false
    });
  });

  it("detects and fills placeholder template sessions", async () => {
    const detectForm = new FormData();
    detectForm.append(
      "file",
      docxFile(`${testToken}-placeholder.docx`, "Name: {{full_name}} Availability: {{availability_answer}}")
    );

    const detectResponse = await PLACEHOLDER_DETECT(formPost("/api/templates/placeholders/detect", detectForm));
    const detected = await detectResponse.json();

    expect(detectResponse.status).toBe(200);
    expect(detected.placeholders).toEqual(["availability_answer", "full_name"]);

    const values = {
      full_name: `${testToken} Placeholder Name`,
      availability_answer: "Available after administrative process."
    };
    const fillForm = new FormData();
    fillForm.append("templateId", detected.id);
    fillForm.append("values", JSON.stringify(values));

    const fillResponse = await PLACEHOLDER_FILL(formPost("/api/templates/placeholders/fill", fillForm));
    const outputBytes = new Uint8Array(await fillResponse.arrayBuffer());
    const outputText = await extractDocxText(outputBytes);

    expect(fillResponse.status).toBe(200);
    expect(fillResponse.headers.get("X-Lamar-Filled-Count")).toBe("2");
    expect(outputText).toContain(`${testToken} Placeholder Name`);
    expect(outputText).toContain("Available after administrative process.");

    const updated = await prisma.templateDocument.findUniqueOrThrow({
      where: {
        id: detected.id
      }
    });
    expect(JSON.parse(updated.mappingsJson ?? "{}").full_name).toBe(`${testToken} Placeholder Name`);
  });
});
