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

function stringifyJson(value: unknown | undefined) {
  return value === undefined ? undefined : JSON.stringify(value);
}

function parseJson<T>(value: string | null): T | null {
  if (!value) {
    return null;
  }

  return JSON.parse(value) as T;
}

function serialize(document: Awaited<ReturnType<typeof prisma.templateDocument.findFirstOrThrow>>) {
  return {
    id: document.id,
    fileName: document.fileName,
    mode: document.mode as TemplateDocumentMode,
    detectedFields: parseJson<unknown>(document.detectedFieldsJson),
    mappings: parseJson<unknown>(document.mappingsJson),
    placeholders: parseJson<unknown>(document.placeholdersJson),
    createdAt: document.createdAt,
    updatedAt: document.updatedAt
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

  const documents = await prisma.templateDocument.findMany({
    where: {
      profileId: DEFAULT_PROFILE_ID
    },
    orderBy: {
      updatedAt: "desc"
    }
  });

  return documents.map(serialize);
}

export async function getTemplateDocument(id: string) {
  await ensureDefaultProfile();

  const document = await prisma.templateDocument.findFirstOrThrow({
    where: {
      id,
      profileId: DEFAULT_PROFILE_ID
    }
  });

  return serialize(document);
}

export async function getTemplateDocumentFile(id: string) {
  await ensureDefaultProfile();

  return prisma.templateDocument.findFirstOrThrow({
    where: {
      id,
      profileId: DEFAULT_PROFILE_ID
    }
  });
}

export async function updateTemplateDocument(id: string, input: UpdateTemplateDocumentInput) {
  await ensureDefaultProfile();

  const document = await prisma.templateDocument.update({
    where: {
      id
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

  await prisma.templateDocument.delete({
    where: {
      id
    }
  });
}
