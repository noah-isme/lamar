import type { AnswerEvidence, ConfidenceLevel, QuestionCategory, SensitivityLevel } from "@lamar/core";
import { prisma } from "./client";

export type ApproveGeneratedAnswerInput = {
  question: string;
  answer: string;
  category: QuestionCategory;
  confidence: ConfidenceLevel;
  sensitivity: SensitivityLevel;
  evidence: AnswerEvidence[];
};

export async function approveGeneratedAnswer(input: ApproveGeneratedAnswerInput) {
  return prisma.generatedAnswer.create({
    data: {
      question: input.question,
      answer: input.answer,
      category: input.category,
      confidence: input.confidence,
      sensitivity: input.sensitivity,
      evidenceJson: JSON.stringify(input.evidence),
      approved: true
    }
  });
}
