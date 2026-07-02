import { DEFAULT_PROFILE_ID, ensureDefaultProfile } from "./profile";
import { prisma } from "./client";

export type TemplateDocumentMode = "smart" | "placeholder";

export type CreateTemplateDocumentInput = {
  fileName: string;
  mode: TemplateDocumentMode;
  originalDocx: Uint8Array;
  detectedFields?: unknown;
  mappings?: unknown;
  placeholders?: unknown;
};

export type UpdateTemplateDocumentInput = {
  detectedFields?: unknown;
  mappings?: unknown;
  placeholders?: unknown;
};

type SerializedTemplateDocument = {
  id: string;
  fileName: string;
  mode: TemplateDocumentMode;
  detectedFields: unknown | null;
  mappings: unknown | null;
  placeholders: unknown | null;
  createdAt: Date;
  updatedAt: Date;
};

type TemplateDocumentRow = {
  id: string;
  fileName: string;
  mode: string;
  detectedFieldsJson: string | null;
  mappingsJson: string | null;
  placeholdersJson: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

type TemplateDocumentFileRow = TemplateDocumentRow & {
  originalDocx: Uint8Array;
};

function stringifyJson(value: unknown | undefined) {
  return value === undefined ? undefined : JSON.stringify(value);
}

function parseJson<T>(value: string | null): T | null {
  if (!value) {
    return null;
  }

  return JSON.parse(value) as T;
}

function parseDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function serialize(document: TemplateDocumentRow): SerializedTemplateDocument {
  return {
    id: document.id,
    fileName: document.fileName,
    mode: document.mode as TemplateDocumentMode,
    detectedFields: parseJson<unknown>(document.detectedFieldsJson),
    mappings: parseJson<unknown>(document.mappingsJson),
    placeholders: parseJson<unknown>(document.placeholdersJson),
    createdAt: parseDate(document.createdAt),
    updatedAt: parseDate(document.updatedAt)
  };
}

export async function createTemplateDocument(input: CreateTemplateDocumentInput) {
  await ensureDefaultProfile();

  const document = await prisma.templateDocument.create({
    data: {
      profileId: DEFAULT_PROFILE_ID,
      fileName: input.fileName,
      mode: input.mode,
      originalDocx: Buffer.from(input.originalDocx),
      detectedFieldsJson: stringifyJson(input.detectedFields),
      mappingsJson: stringifyJson(input.mappings),
      placeholdersJson: stringifyJson(input.placeholders)
    }
  });

  return serialize(document);
}

export async function listTemplateDocuments() {
  await ensureDefaultProfile();

  const documents = await prisma.$queryRaw<TemplateDocumentRow[]>`
    SELECT id, fileName, mode, detectedFieldsJson, mappingsJson, placeholdersJson, createdAt, updatedAt
    FROM TemplateDocument
    WHERE profileId = ${DEFAULT_PROFILE_ID} AND archivedAt IS NULL
    ORDER BY updatedAt DESC
  `;

  return documents.map(serialize);
}

export async function getTemplateDocument(id: string) {
  await ensureDefaultProfile();

  const [document] = await prisma.$queryRaw<TemplateDocumentRow[]>`
    SELECT id, fileName, mode, detectedFieldsJson, mappingsJson, placeholdersJson, createdAt, updatedAt
    FROM TemplateDocument
    WHERE id = ${id} AND profileId = ${DEFAULT_PROFILE_ID} AND archivedAt IS NULL
    LIMIT 1
  `;

  if (!document) {
    throw new Error("Template session not found.");
  }

  return serialize(document);
}

export async function getTemplateDocumentFile(id: string) {
  await ensureDefaultProfile();

  const [document] = await prisma.$queryRaw<TemplateDocumentFileRow[]>`
    SELECT id, fileName, mode, originalDocx, detectedFieldsJson, mappingsJson, placeholdersJson, createdAt, updatedAt
    FROM TemplateDocument
    WHERE id = ${id} AND profileId = ${DEFAULT_PROFILE_ID} AND archivedAt IS NULL
    LIMIT 1
  `;

  if (!document) {
    throw new Error("Template session not found.");
  }

  return {
    ...document,
    originalDocx: Buffer.from(document.originalDocx)
  };
}

export async function updateTemplateDocument(id: string, input: UpdateTemplateDocumentInput) {
  await ensureDefaultProfile();

  const existing = await getTemplateDocument(id);

  const document = await prisma.templateDocument.update({
    where: {
      id: existing.id
    },
    data: {
      detectedFieldsJson: stringifyJson(input.detectedFields),
      mappingsJson: stringifyJson(input.mappings),
      placeholdersJson: stringifyJson(input.placeholders)
    }
  });

  return serialize(document);
}

export async function deleteTemplateDocument(id: string) {
  await ensureDefaultProfile();

  const result = await prisma.$executeRaw`
    UPDATE TemplateDocument
    SET archivedAt = ${new Date()}, updatedAt = ${new Date()}
    WHERE id = ${id} AND profileId = ${DEFAULT_PROFILE_ID} AND archivedAt IS NULL
  `;

  if (result === 0) {
    throw new Error("Template session not found.");
  }
}
