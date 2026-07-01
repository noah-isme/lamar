import type { AnswerEvidence, ConfidenceLevel, QuestionCategory, SensitivityLevel } from "@lamar/core";
import { prisma } from "./client";

export type ApproveGeneratedAnswerInput = {
  id?: string;
  question: string;
  answer: string;
  category: QuestionCategory;
  confidence: ConfidenceLevel;
  sensitivity: SensitivityLevel;
  evidence: AnswerEvidence[];
};

export type SaveGeneratedAnswerDraftInput = ApproveGeneratedAnswerInput;

export async function saveGeneratedAnswerDraft(input: SaveGeneratedAnswerDraftInput) {
  return prisma.generatedAnswer.create({
    data: {
      question: input.question,
      answer: input.answer,
      category: input.category,
      confidence: input.confidence,
      sensitivity: input.sensitivity,
      evidenceJson: JSON.stringify(input.evidence),
      approved: false
    }
  });
}

export async function approveGeneratedAnswer(input: ApproveGeneratedAnswerInput) {
  if (input.id) {
    return prisma.generatedAnswer.update({
      where: {
        id: input.id
      },
      data: {
        answer: input.answer,
        category: input.category,
        confidence: input.confidence,
        sensitivity: input.sensitivity,
        evidenceJson: JSON.stringify(input.evidence),
        approved: true
      }
    });
  }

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
