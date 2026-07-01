import { closeSync, existsSync, mkdirSync, openSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { prisma } from "@lamar/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST } from "./route";

const testToken = `question-vitest-${Date.now()}`;
const dbPath = join(process.cwd(), "packages", "database", "prisma", "dev.db");

async function ensureSchema() {
  mkdirSync(dirname(dbPath), {
    recursive: true
  });

  if (!existsSync(dbPath)) {
    closeSync(openSync(dbPath, "w"));
  }

  const migration = readFileSync(
    join(process.cwd(), "packages", "database", "prisma", "migrations", "20260630150000_init", "migration.sql"),
    "utf8"
  )
    .replaceAll("CREATE TABLE", "CREATE TABLE IF NOT EXISTS")
    .replaceAll("CREATE UNIQUE INDEX", "CREATE UNIQUE INDEX IF NOT EXISTS");

  for (const statement of migration.split(";")) {
    const trimmed = statement.trim();

    if (trimmed) {
      await prisma.$executeRawUnsafe(trimmed);
    }
  }
}

function generateRequest(questions: string[]) {
  return new Request("http://localhost/api/questions/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ questions })
  });
}

describe("questions generate API", () => {
  beforeAll(async () => {
    await ensureSchema();
    await prisma.profile.upsert({
      where: {
        id: "local-profile"
      },
      create: {
        id: "local-profile"
      },
      update: {}
    });
    await prisma.skill.create({
      data: {
        profileId: "local-profile",
        name: `${testToken} TypeScript`,
        category: "Programming"
      }
    });
    await prisma.answerBankItem.create({
      data: {
        profileId: "local-profile",
        question: `${testToken} motivation`,
        answer: `${testToken} answer bank motivation`,
        category: "motivation",
        isSensitive: false
      }
    });
  });

  afterAll(async () => {
    await prisma.generatedAnswer.deleteMany({
      where: {
        question: {
          contains: testToken
        }
      }
    });
    await prisma.answerBankItem.deleteMany({
      where: {
        question: {
          contains: testToken
        }
      }
    });
    await prisma.skill.deleteMany({
      where: {
        name: {
          contains: testToken
        }
      }
    });
    await prisma.$disconnect();
  });

  it("generates answers from evidence and stores drafts", async () => {
    const response = await POST(
      generateRequest([`What programming skills include ${testToken}?`, `Why do you want this role ${testToken}?`])
    );

    expect(response.status).toBe(200);
    const payload = await response.json();

    expect(payload.contextCount).toBeGreaterThanOrEqual(2);
    expect(payload.answers).toHaveLength(2);
    expect(payload.answers[0].id).toEqual(expect.any(String));
    expect(payload.answers[0].evidence[0].sourceType).toBe("profile");
    expect(payload.answers[1].evidence[0].sourceType).toBe("answer_bank");

    const persistedDrafts = await prisma.generatedAnswer.findMany({
      where: {
        id: {
          in: payload.answers.map((answer: { id: string }) => answer.id)
        }
      }
    });

    expect(persistedDrafts).toHaveLength(2);
    expect(persistedDrafts.every((answer) => answer.approved === false)).toBe(true);
  });
});
