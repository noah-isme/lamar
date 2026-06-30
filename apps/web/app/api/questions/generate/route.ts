import { generateDraftAnswer, type KnowledgeItem, type QuestionCategory } from "@lamar/core";
import { getDefaultProfile, listAnswerBankItems } from "@lamar/database";
import { NextResponse } from "next/server";
import { profileRecordToKnowledgeItems } from "@/lib/server/profile-mapping";
import { generateQuestionsSchema } from "@/lib/server/schemas";

function answerBankToKnowledgeItems(items: Awaited<ReturnType<typeof listAnswerBankItems>>): KnowledgeItem[] {
  return items.map((item) => ({
    sourceType: "answer_bank",
    sourceId: item.id,
    category: item.category as QuestionCategory,
    summary: `Saved answer bank item for: ${item.question}`,
    content: item.answer,
    confidence: "high"
  }));
}

export async function POST(request: Request) {
  const { questions } = generateQuestionsSchema.parse(await request.json());
  const [profile, answerBankItems] = await Promise.all([getDefaultProfile(), listAnswerBankItems()]);
  const context = [...profileRecordToKnowledgeItems(profile), ...answerBankToKnowledgeItems(answerBankItems)];
  const answers = questions.map((question) => generateDraftAnswer({ question, context }));

  return NextResponse.json({
    contextCount: context.length,
    answers
  });
}
