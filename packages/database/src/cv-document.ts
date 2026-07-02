import { DEFAULT_PROFILE_ID, ensureDefaultProfile } from "./profile";
import { prisma } from "./client";

export type CreateCvDocumentInput = {
  fileName: string;
  rawText: string;
};

export async function createCvDocument(input: CreateCvDocumentInput) {
  await ensureDefaultProfile();

  return prisma.cvDocument.create({
    data: {
      profileId: DEFAULT_PROFILE_ID,
      fileName: input.fileName,
      rawText: input.rawText
    }
  });
}

export async function listCvDocuments() {
  await ensureDefaultProfile();

  return prisma.cvDocument.findMany({
    where: {
      profileId: DEFAULT_PROFILE_ID
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

export async function getCvDocument(id: string) {
  await ensureDefaultProfile();

  return prisma.cvDocument.findFirstOrThrow({
    where: {
      id,
      profileId: DEFAULT_PROFILE_ID
    }
  });
}

export async function updateCvDocumentExtractedJson(id: string, extractedJson: unknown) {
  const existing = await getCvDocument(id);

  return prisma.cvDocument.update({
    where: {
      id: existing.id
    },
    data: {
      extractedJson: JSON.stringify(extractedJson)
    }
  });
}
