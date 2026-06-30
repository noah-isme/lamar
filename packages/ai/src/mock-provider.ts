import { classifyQuestion, isSensitiveCategory } from "@lamar/core";
import type { AiProvider, ClassifyQuestionInput, ExtractCvFactsInput, GenerateAnswerInput } from "./provider";

export class MockAiProvider implements AiProvider {
  async generateAnswer(input: GenerateAnswerInput) {
    const firstEvidence = input.context[0];

    if (!firstEvidence) {
      return {
        answer: "NEEDS_USER_INPUT",
        confidence: "low" as const,
        requiresUserReview: true,
        evidence: []
      };
    }

    return {
      answer: firstEvidence.summary,
      confidence: firstEvidence.sourceType === "cv" ? ("medium" as const) : ("high" as const),
      requiresUserReview: isSensitiveCategory(input.category),
      evidence: input.context
    };
  }

  async extractCvFacts(input: ExtractCvFactsInput) {
    const lines = input.rawText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    return {
      facts: {
        rawLineCount: lines.length,
        preview: lines.slice(0, 8)
      }
    };
  }

  async classifyQuestion(input: ClassifyQuestionInput) {
    return {
      category: classifyQuestion(input.question)
    };
  }
}
