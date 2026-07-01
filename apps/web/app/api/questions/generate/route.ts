import { generateDraftAnswer, type KnowledgeItem, type QuestionCategory } from "@lamar/core";
import { getDefaultProfile, listAnswerBankItems, listCvDocuments, saveGeneratedAnswerDraft } from "@lamar/database";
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

function cvToKnowledgeItems(items: Awaited<ReturnType<typeof listCvDocuments>>): KnowledgeItem[] {
  return items.map((item) => ({
    sourceType: "cv",
    sourceId: item.id,
    summary: `Extracted CV text from ${item.fileName}.`,
    content: item.rawText,
    confidence: "medium"
  }));
}

export async function POST(request: Request) {
  const { questions } = generateQuestionsSchema.parse(await request.json());
  const [profile, answerBankItems, cvDocuments] = await Promise.all([
    getDefaultProfile(),
    listAnswerBankItems(),
    listCvDocuments()
  ]);
  const context = [
    ...profileRecordToKnowledgeItems(profile),
    ...answerBankToKnowledgeItems(answerBankItems),
    ...cvToKnowledgeItems(cvDocuments)
  ];
  const generatedAnswers = questions.map((question) => generateDraftAnswer({ question, context }));
  const persistedAnswers = await Promise.all(
    generatedAnswers.map(async (answer) => {
      const persisted = await saveGeneratedAnswerDraft({
        question: answer.question,
        answer: answer.answer,
        category: answer.category,
        confidence: answer.confidence,
        sensitivity: answer.sensitivity,
        evidence: answer.evidence
      });

      return {
        id: persisted.id,
        ...answer
      };
    })
  );

  return NextResponse.json({
    contextCount: context.length,
    answers: persistedAnswers
  });
}
