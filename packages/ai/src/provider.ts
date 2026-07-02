import type { AnswerEvidence, ConfidenceLevel, KnowledgeItem, QuestionCategory } from "@lamar/core";

export type GenerateAnswerInput = {
  question: string;
  category: QuestionCategory;
  context: KnowledgeItem[];
  instruction: string;
  language?: "en" | "id";
};

export type GenerateAnswerResult = {
  answer: string;
  confidence: ConfidenceLevel;
  requiresUserReview: boolean;
  evidence: AnswerEvidence[];
};

export type ExtractCvFactsInput = {
  rawText: string;
};

export type ExtractCvFactsResult = {
  facts: Record<string, unknown>;
};

export type ClassifyQuestionInput = {
  question: string;
};

export type ClassifyQuestionResult = {
  category: QuestionCategory;
};

export interface AiProvider {
  generateAnswer(input: GenerateAnswerInput): Promise<GenerateAnswerResult>;
  extractCvFacts(input: ExtractCvFactsInput): Promise<ExtractCvFactsResult>;
  classifyQuestion(input: ClassifyQuestionInput): Promise<ClassifyQuestionResult>;
}
