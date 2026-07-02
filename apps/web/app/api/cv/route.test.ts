import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createCvDocument, prisma, upsertDefaultProfile } from "@lamar/database";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as EXTRACT } from "./extract/route";
import { POST as MERGE } from "./merge/route";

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
