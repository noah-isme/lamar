import { describe, expect, it } from "vitest";
import { generateDraftAnswer } from "../src/answer-generation";
import type { KnowledgeItem } from "../src/types";

describe("generateDraftAnswer", () => {
  it("returns needs_user_input when no context is available", () => {
    const answer = generateDraftAnswer({
      question: "Are you currently bound by a contract with another company?"
    });

    expect(answer.status).toBe("needs_user_input");
    expect(answer.confidence).toBe("low");
    expect(answer.answer).toBe("");
  });

  it("uses answer bank matches with high confidence", () => {
    const context: KnowledgeItem[] = [
      {
        sourceType: "answer_bank",
        category: "availability",
        summary: "Saved availability answer.",
        content: "I can start working after completing the required administrative process."
      }
    ];

    const answer = generateDraftAnswer({
      question: "When can you start working?",
      context
    });

    expect(answer.status).toBe("draft_ready");
    expect(answer.confidence).toBe("high");
    expect(answer.evidence[0]?.sourceType).toBe("answer_bank");
  });

  it("uses CV-derived answers with medium confidence", () => {
    const context: KnowledgeItem[] = [
      {
        sourceType: "cv",
        category: "technical_skill",
        summary: "CV skills section lists TypeScript, React, and Node.js.",
        content: "My technical skills include TypeScript, React, Node.js, and SQL."
      }
    ];

    const answer = generateDraftAnswer({
      question: "What programming skills do you have?",
      context
    });

    expect(answer.status).toBe("draft_ready");
    expect(answer.confidence).toBe("medium");
    expect(answer.answer).toContain("TypeScript");
  });

  it("requires review for sensitive answers even when context exists", () => {
    const context: KnowledgeItem[] = [
      {
        sourceType: "profile",
        category: "relocation",
        summary: "Relocation preference from confirmed profile.",
        content: "I am open to relocation if the role and working conditions are clearly agreed."
      }
    ];

    const answer = generateDraftAnswer({
      question: "Are you willing to work outside the city?",
      context
    });

    expect(answer.sensitivity).toBe("sensitive");
    expect(answer.status).toBe("requires_user_review");
    expect(answer.confidence).toBe("high");
  });

  it("prioritizes category matches over incidental text overlap", () => {
    const context: KnowledgeItem[] = [
      {
        sourceType: "profile",
        category: "work_experience",
        summary: "Confirmed work experience from profile.",
        content: "Developer\nBuilt work tools."
      },
      {
        sourceType: "profile",
        category: "relocation",
        summary: "Confirmed relocation preference from profile.",
        content: "Open to relocation with agreed conditions."
      }
    ];

    const answer = generateDraftAnswer({
      question: "Are you willing to work outside the city?",
      context
    });

    expect(answer.category).toBe("relocation");
    expect(answer.answer).toBe("Open to relocation with agreed conditions.");
    expect(answer.evidence[0]?.summary).toBe("Confirmed relocation preference from profile.");
  });
});
