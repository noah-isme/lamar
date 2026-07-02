import { AiProviderError, createAiProvider, getAiProviderStatus, type AiProvider } from "@lamar/ai";
import {
  generateDraftAnswer,
  isSensitiveCategory,
  retrieveRelevantContext,
  type GeneratedAnswer,
  type KnowledgeItem,
  type QuestionCategory
} from "@lamar/core";
import { getDefaultProfile, listAnswerBankItems, listCvDocuments, saveGeneratedAnswerDraft } from "@lamar/database";
import { NextResponse } from "next/server";
import { profileRecordToKnowledgeItems } from "@/lib/server/profile-mapping";
import { generateQuestionsSchema } from "@/lib/server/schemas";

const answerInstruction =
  "Answer only using the provided context. Do not invent personal facts. Return NEEDS_USER_INPUT when the context is insufficient.";
const maxProviderContextItems = 5;
const maxProviderContextChars = 1600;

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

function providerErrorStatus(error: AiProviderError) {
  return error.code === "missing_config" || error.code === "invalid_config" ? 400 : 502;
}

function compactContent(question: string, content: string) {
  const normalizedQuestionTokens = question
    .toLowerCase()
    .split(/\W+/)
    .filter((token) => token.length > 3);
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const matchingLines = lines.filter((line) => {
    const normalizedLine = line.toLowerCase();
    return normalizedQuestionTokens.some((token) => normalizedLine.includes(token));
  });
  const selected = matchingLines.length > 0 ? matchingLines.slice(0, 8).join("\n") : lines.slice(0, 12).join("\n");

  return selected.slice(0, maxProviderContextChars);
}

function minimizeProviderContext(question: string, context: KnowledgeItem[]) {
  return context.slice(0, maxProviderContextItems).map((item) => ({
    ...item,
    content: compactContent(question, item.content)
  }));
}

async function classifyWithFallback(provider: AiProvider, question: string, fallback: GeneratedAnswer) {
  try {
    return (await provider.classifyQuestion({ question })).category;
  } catch {
    return fallback.category;
  }
}

async function generateProviderAnswer(provider: AiProvider, question: string, context: KnowledgeItem[]): Promise<GeneratedAnswer> {
  const fallback = generateDraftAnswer({ question, context });
  const category = await classifyWithFallback(provider, question, fallback);
  const isSensitive = isSensitiveCategory(category);
  const relevantContext = retrieveRelevantContext(question, category, context);

  if (relevantContext.length === 0) {
    return {
      question,
      category,
      sensitivity: isSensitive ? "sensitive" : "normal",
      confidence: "low",
      answer: "",
      status: "needs_user_input",
      evidence: []
    };
  }

  const result = await provider.generateAnswer({
    question,
    category,
    context: minimizeProviderContext(question, relevantContext),
    instruction: answerInstruction
  });
  const answer = result.answer.trim();

  if (!answer || answer === "NEEDS_USER_INPUT") {
    return {
      question,
      category,
      sensitivity: isSensitive ? "sensitive" : "normal",
      confidence: "low",
      answer: "",
      status: "needs_user_input",
      evidence: []
    };
  }

  return {
    question,
    category,
    sensitivity: isSensitive ? "sensitive" : "normal",
    confidence: result.confidence,
    answer,
    status: isSensitive || result.requiresUserReview ? "requires_user_review" : "draft_ready",
    evidence: result.evidence
  };
}

export async function POST(request: Request) {
  try {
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
    const providerStatus = getAiProviderStatus();
    const provider = createAiProvider();
    const generatedAnswers =
      providerStatus.provider === "mock"
        ? questions.map((question) => generateDraftAnswer({ question, context }))
        : await Promise.all(questions.map((question) => generateProviderAnswer(provider, question, context)));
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
  } catch (error) {
    if (error instanceof AiProviderError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code
        },
        {
          status: providerErrorStatus(error)
        }
      );
    }

    throw error;
  }
}
