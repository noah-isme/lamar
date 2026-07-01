import { mkdirSync, readFileSync, closeSync, existsSync, openSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@lamar/database";
import { DELETE } from "./[id]/route";
import { GET, POST } from "./route";

const testToken = `vitest-${Date.now()}`;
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

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/answer-bank", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
}

describe("answer bank API", () => {
  beforeAll(async () => {
    await ensureSchema();
    await prisma.answerBankItem.deleteMany({
      where: {
        question: {
          contains: testToken
        }
      }
    });
  });

  afterAll(async () => {
    await prisma.answerBankItem.deleteMany({
      where: {
        question: {
          contains: testToken
        }
      }
    });
    await prisma.$disconnect();
  });

  it("creates, deduplicates, filters, and deletes answer bank items", async () => {
    const question = `${testToken} contract status question`;
    const createResponse = await POST(
      jsonRequest({
        question,
        answer: "Initial answer.",
        category: "contract_status",
        isSensitive: true
      })
    );

    expect(createResponse.status).toBe(200);
    const created = await createResponse.json();
    expect(created.question).toBe(question);
    expect(created.isSensitive).toBe(true);

    const updateResponse = await POST(
      jsonRequest({
        question: `  ${question}  `,
        answer: "Updated answer.",
        category: "contract_status",
        isSensitive: true
      })
    );
    const updated = await updateResponse.json();

    expect(updated.id).toBe(created.id);
    expect(updated.answer).toBe("Updated answer.");

    const filteredResponse = await GET(
      new Request(`http://localhost/api/answer-bank?q=${testToken}%20updated&category=contract_status&sensitiveOnly=true`)
    );
    const filtered = await filteredResponse.json();

    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(created.id);

    const deleteResponse = await DELETE(new Request(`http://localhost/api/answer-bank/${created.id}`), {
      params: Promise.resolve({
        id: created.id
      })
    });

    expect(deleteResponse.status).toBe(204);

    const finalResponse = await GET(new Request(`http://localhost/api/answer-bank?q=${testToken}`));
    const finalItems = await finalResponse.json();
    expect(finalItems).toHaveLength(0);
  });
});
