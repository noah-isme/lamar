import { DEFAULT_PROFILE_ID, ensureDefaultProfile } from "./profile";
import { prisma } from "./client";

export type UpsertAnswerBankItemInput = {
  question: string;
  answer: string;
  category: string;
  isSensitive: boolean;
};

export async function listAnswerBankItems() {
  await ensureDefaultProfile();

  return prisma.answerBankItem.findMany({
    where: {
      profileId: DEFAULT_PROFILE_ID
    },
    orderBy: {
      updatedAt: "desc"
    }
  });
}

export async function createAnswerBankItem(input: UpsertAnswerBankItemInput) {
  await ensureDefaultProfile();

  return prisma.answerBankItem.create({
    data: {
      profileId: DEFAULT_PROFILE_ID,
      question: input.question,
      answer: input.answer,
      category: input.category,
      isSensitive: input.isSensitive
    }
  });
}

export async function updateAnswerBankItem(id: string, input: UpsertAnswerBankItemInput) {
  await ensureDefaultProfile();

  return prisma.answerBankItem.update({
    where: {
      id
    },
    data: {
      question: input.question,
      answer: input.answer,
      category: input.category,
      isSensitive: input.isSensitive
    }
  });
}

export async function deleteAnswerBankItem(id: string) {
  await ensureDefaultProfile();

  await prisma.answerBankItem.delete({
    where: {
      id
    }
  });
}
