import { classifyQuestion, normalizeQuestion } from "./classification";
import { isSensitiveCategory } from "./sensitivity";
import type {
  AnswerEvidence,
  ConfidenceLevel,
  GeneratedAnswer,
  KnowledgeItem,
  QuestionCategory
} from "./types";

export type GenerateDraftAnswerInput = {
  question: string;
  context?: KnowledgeItem[];
};

function confidenceRank(confidence: ConfidenceLevel): number {
  return confidence === "high" ? 3 : confidence === "medium" ? 2 : 1;
}

function estimateConfidence(item: KnowledgeItem): ConfidenceLevel {
  if (item.confidence) {
    return item.confidence;
  }

  if (item.sourceType === "answer_bank" || item.sourceType === "profile") {
    return "high";
  }

  if (item.sourceType === "cv") {
    return "medium";
  }

  return "low";
}

function hasTextOverlap(question: string, item: KnowledgeItem): boolean {
  const haystack = normalizeQuestion(`${item.summary} ${item.content}`);
  const tokens = normalizeQuestion(question)
    .split(" ")
    .filter((token) => token.length > 3);

  return tokens.some((token) => haystack.includes(token));
}

export function retrieveRelevantContext(
  question: string,
  category: QuestionCategory,
  context: KnowledgeItem[] = []
): KnowledgeItem[] {
  const categoryMatches = context.filter((item) => item.category === category);
  const candidates =
    categoryMatches.length > 0 ? categoryMatches : context.filter((item) => hasTextOverlap(question, item));

  return candidates.sort(
    (left, right) => confidenceRank(estimateConfidence(right)) - confidenceRank(estimateConfidence(left))
  );
}

function toEvidence(item: KnowledgeItem): AnswerEvidence {
  return {
    sourceType: item.sourceType,
    sourceId: item.sourceId,
    summary: item.summary
  };
}

function chooseAnswerText(item: KnowledgeItem): string {
  return item.content.trim();
}

export function generateDraftAnswer(input: GenerateDraftAnswerInput): GeneratedAnswer {
  const normalized = normalizeQuestion(input.question);
  const category = classifyQuestion(normalized);
  const isSensitive = isSensitiveCategory(category);
  const relevantContext = retrieveRelevantContext(normalized, category, input.context);

  if (relevantContext.length === 0) {
    return {
      question: input.question,
      category,
      sensitivity: isSensitive ? "sensitive" : "normal",
      confidence: "low",
      answer: "",
      status: "needs_user_input",
      evidence: []
    };
  }

  const bestContext = relevantContext[0];
  const confidence = estimateConfidence(bestContext);

  return {
    question: input.question,
    category,
    sensitivity: isSensitive ? "sensitive" : "normal",
    confidence,
    answer: chooseAnswerText(bestContext),
    status: isSensitive ? "requires_user_review" : "draft_ready",
    evidence: relevantContext.map(toEvidence)
  };
}
