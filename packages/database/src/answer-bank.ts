import { DEFAULT_PROFILE_ID, ensureDefaultProfile } from "./profile";
import { prisma } from "./client";

export type UpsertAnswerBankItemInput = {
  question: string;
  answer: string;
  category: string;
  isSensitive: boolean;
};

export type ListAnswerBankItemsInput = {
  query?: string;
  category?: string;
  sensitiveOnly?: boolean;
};

function normalizeQuestion(question: string): string {
  return question.trim().replace(/\s+/g, " ").toLowerCase();
}

export async function listAnswerBankItems(input: ListAnswerBankItemsInput = {}) {
  await ensureDefaultProfile();

  const items = await prisma.answerBankItem.findMany({
    where: {
      profileId: DEFAULT_PROFILE_ID,
      ...(input.category ? { category: input.category } : {}),
      ...(input.sensitiveOnly ? { isSensitive: true } : {})
    },
    orderBy: {
      updatedAt: "desc"
    }
  });

  const tokens = input.query
    ?.trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (!tokens || tokens.length === 0) {
    return items;
  }

  return items.filter((item) => {
    const haystack = [item.question, item.answer, item.category, item.isSensitive ? "sensitive" : "normal"]
      .join(" ")
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });
}

export async function createOrUpdateAnswerBankItem(input: UpsertAnswerBankItemInput) {
  await ensureDefaultProfile();

  const existingItems = await prisma.answerBankItem.findMany({
    where: {
      profileId: DEFAULT_PROFILE_ID
    }
  });
  const normalizedQuestion = normalizeQuestion(input.question);
  const existingItem = existingItems.find((item) => normalizeQuestion(item.question) === normalizedQuestion);

  if (existingItem) {
    return prisma.answerBankItem.update({
      where: {
        id: existingItem.id
      },
      data: {
        answer: input.answer,
        category: input.category,
        isSensitive: input.isSensitive
      }
    });
  }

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

export const createAnswerBankItem = createOrUpdateAnswerBankItem;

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
