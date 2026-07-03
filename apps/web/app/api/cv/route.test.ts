import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createCvDocument, prisma, upsertDefaultProfile } from "@lamar/database";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as EXTRACT } from "./extract/route";
import { POST as MERGE } from "./merge/route";
import { GET, POST } from "./route";

const testToken = `cv-vitest-${Date.now()}`;
const dbPath = join(process.cwd(), "packages", "database", "prisma", "dev.db");
const migrationsPath = join(process.cwd(), "packages", "database", "prisma", "migrations");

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

function jsonRequest(url: string, body: unknown) {
  return new Request(`http://localhost${url}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
}

const docxMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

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

function fileRequest(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  return new Request("http://localhost/api/cv", {
    method: "POST",
    body: formData
  });
}

function geminiResponse(payload: unknown) {
  return {
    output_text: JSON.stringify(payload)
  };
}

describe("CV extraction and merge APIs", () => {
  beforeAll(async () => {
    await ensureSchema();
    await upsertDefaultProfile({
      fullName: "",
      headline: "",
      email: "",
      phone: "",
      address: "",
      education: [],
      experiences: [],
      projects: [],
      skills: [
        {
          name: "TypeScript",
          category: "Technical"
        }
      ],
      availability: "",
      expectedSalary: "",
      relocationPreference: "",
      currentEmployment: "",
      contractStatus: "",
      partTimeStatus: ""
    });
  });

  afterAll(async () => {
    await prisma.cvDocument.deleteMany({
      where: {
        fileName: {
          contains: testToken
        }
      }
    });
    await prisma.skill.deleteMany({
      where: {
        name: {
          in: ["React", "SQL"]
        }
      }
    });
    await prisma.$disconnect();
  });

  beforeEach(() => {
    vi.stubEnv("AI_PROVIDER", "mock");
    vi.stubEnv("GEMINI_API_KEY", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("imports DOCX CV text and rejects unsupported PDF or empty DOCX input", async () => {
    const importResponse = await POST(
      fileRequest(
        new File([docxBytes(`${testToken} Import Applicant\nSkills: TypeScript`)], `${testToken}-upload.docx`, {
          type: docxMime
        })
      )
    );
    const imported = await importResponse.json();

    expect(importResponse.status).toBe(201);
    expect(imported.rawText).toContain(`${testToken} Import Applicant`);
    expect(imported.format).toBe("docx");

    const pdfResponse = await POST(
      fileRequest(
        new File([new Uint8Array([37, 80, 68, 70])], `${testToken}-upload.pdf`, {
          type: "application/pdf"
        })
      )
    );
    const pdfPayload = await pdfResponse.json();

    expect(pdfResponse.status).toBe(400);
    expect(pdfPayload.error).toContain("PDF CV import is not supported yet");

    const emptyResponse = await POST(
      fileRequest(
        new File([docxBytes("")], `${testToken}-empty.docx`, {
          type: docxMime
        })
      )
    );
    const emptyPayload = await emptyResponse.json();

    expect(emptyResponse.status).toBe(400);
    expect(emptyPayload.error).toContain("No readable CV text");
  });

  it("extracts structured facts and merges reviewed selections without duplicating profile rows", async () => {
    const cvDocument = await createCvDocument({
      fileName: `${testToken}-cv.docx`,
      rawText: [
        "Jane Applicant",
        "Frontend Developer",
        "jane@example.com",
        "+62 812 3456 7890",
        "Skills: TypeScript, React, SQL",
        "Universitas Indonesia - Computer Science - 2018 - 2022",
        "Frontend Developer at PT Example - 2022 - 2024",
        "Project: Applicant Assistant - Next.js, Prisma"
      ].join("\n")
    });

    const extractResponse = await EXTRACT(
      jsonRequest("/api/cv/extract", {
        cvDocumentId: cvDocument.id
      })
    );
    const extracted = await extractResponse.json();

    expect(extractResponse.status).toBe(200);
    expect(extracted.facts.personal.fullName).toBe("Jane Applicant");
    expect(extracted.facts.personal.email).toBe("jane@example.com");
    expect(extracted.facts.skills.map((skill: { name: string }) => skill.name)).toEqual(["TypeScript", "React", "SQL"]);
    expect(extracted.facts.projects[0]?.name).toBe("Applicant Assistant");
    expect(extracted.duplicateHints.skills).toEqual([true, false, false]);

    const persistedCv = await prisma.cvDocument.findUniqueOrThrow({
      where: {
        id: cvDocument.id
      }
    });
    expect(JSON.parse(persistedCv.extractedJson ?? "{}").personal.email).toBe("jane@example.com");

    const mergeResponse = await MERGE(
      jsonRequest("/api/cv/merge", {
        facts: extracted.facts,
        selected: {
          personal: {
            fullName: true,
            headline: true,
            email: true,
            phone: true,
            address: false
          },
          education: [0],
          experiences: [0],
          projects: [0],
          skills: [0, 1, 2]
        }
      })
    );
    const merged = await mergeResponse.json();

    expect(mergeResponse.status).toBe(200);
    expect(merged.profile.fullName).toBe("Jane Applicant");
    expect(merged.profile.skills.map((skill: { name: string }) => skill.name).sort()).toEqual(["React", "SQL", "TypeScript"]);
    expect(merged.summary.skillsAdded).toBe(2);
    expect(merged.summary.duplicatesSkipped.skills).toBe(1);
    expect(merged.summary.educationAdded).toBe(1);
    expect(merged.summary.experiencesAdded).toBe(1);
    expect(merged.summary.projectsAdded).toBe(1);

    const listResponse = await GET();
    const listed = await listResponse.json();
    const listedDocument = listed.find((item: { id: string }) => item.id === cvDocument.id);
    expect(listedDocument.extractedFacts.personal.email).toBe("jane@example.com");
    expect(listedDocument.duplicateHints.skills).toEqual([true, true, true]);
  });

  it("merges Gemini month-year experience dates without invalid Date failures", async () => {
    const mergeResponse = await MERGE(
      jsonRequest("/api/cv/merge", {
        facts: {
          personal: {
            fullName: "",
            headline: "",
            email: "",
            phone: "",
            address: ""
          },
          education: [],
          experiences: [
            {
              company: `${testToken} Buroq Sakti`,
              role: "Customer Service (Magang)",
              description: "Membantu proses aktivasi akun dan kendala teknis pengguna.",
              startDate: "Jan 2022",
              endDate: "Apr 2024"
            },
            {
              company: `${testToken} Current Company`,
              role: "Web Developer",
              description: "Mengembangkan backend dan API.",
              startDate: "Mei 2024",
              endDate: "Sekarang"
            }
          ],
          projects: [],
          skills: [],
          warnings: [],
          sourceSummary: ""
        },
        selected: {
          personal: {
            fullName: false
          },
          education: [],
          experiences: [0, 1],
          projects: [],
          skills: []
        }
      })
    );
    const merged = await mergeResponse.json();

    expect(mergeResponse.status).toBe(200);
    expect(merged.summary.experiencesAdded).toBe(2);

    const records = await prisma.experience.findMany({
      where: {
        company: {
          startsWith: testToken
        }
      },
      orderBy: {
        company: "asc"
      }
    });
    expect(records).toHaveLength(2);
    const current = records.find((record) => record.company.includes("Current Company"));
    const internship = records.find((record) => record.company.includes("Buroq Sakti"));
    expect(current?.startDate?.toISOString().slice(0, 10)).toBe("2024-05-01");
    expect(current?.endDate).toBeNull();
    expect(internship?.startDate?.toISOString().slice(0, 10)).toBe("2022-01-01");
    expect(internship?.endDate?.toISOString().slice(0, 10)).toBe("2024-04-01");
  });

  it("uses the configured Gemini provider for CV extraction", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify(
          geminiResponse({
            personal: {
              fullName: "Gemini Applicant",
              headline: "Backend Developer",
              email: "gemini@example.com",
              phone: "",
              address: ""
            },
            education: [],
            experiences: [],
            projects: [],
            skills: [
              {
                name: "Node.js",
                category: "Technical"
              }
            ],
            warnings: [],
            sourceSummary: "Extracted by Gemini."
          })
        ),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        }
      )
    );
    vi.stubGlobal("fetch", fetchMock);
    const cvDocument = await createCvDocument({
      fileName: `${testToken}-gemini-cv.docx`,
      rawText: "Gemini Applicant\nBackend Developer\ngemini@example.com\nSkills: Node.js"
    });

    const extractResponse = await EXTRACT(
      jsonRequest("/api/cv/extract", {
        cvDocumentId: cvDocument.id
      })
    );
    const extracted = await extractResponse.json();

    expect(extractResponse.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(extracted.facts.personal.fullName).toBe("Gemini Applicant");
    expect(extracted.facts.skills).toEqual([
      {
        name: "Node.js",
        category: "Technical"
      }
    ]);
  });
});
