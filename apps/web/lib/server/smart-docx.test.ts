import { describe, expect, it } from "vitest";
import { enrichSmartFieldSuggestions, type SmartFieldCandidate } from "./smart-docx";

const baseTarget: SmartFieldCandidate["answerTarget"] = {
  location: {
    blockType: "table",
    blockIndex: 0,
    rowIndex: 0,
    cellIndex: 1
  },
  mode: "replace"
};

const profile = {
  id: "local-profile",
  fullName: "Noah Isme",
  email: "noah@example.com",
  phone: null,
  address: "Jakarta",
  preferences: {
    id: "preferences",
    availability: "Can start after administrative process.",
    expectedSalary: null,
    relocationPreference: "Open to relocation after review.",
    currentEmployment: null,
    contractStatus: null,
    partTimeStatus: null
  },
  education: [],
  experiences: [],
  skills: [],
  projects: []
} as never;

describe("smart docx enrichment", () => {
  it("uses direct profile values for mapped personal fields", () => {
    const [suggestion] = enrichSmartFieldSuggestions(
      [
        {
          id: "field-name",
          labelText: "Nama lengkap",
          normalizedLabel: "nama lengkap",
          category: "fullName",
          answerTarget: baseTarget,
          detectionStrategy: "same_row_next_empty_cell",
          confidence: "high",
          isSensitive: false
        }
      ],
      profile,
      []
    );

    expect(suggestion.suggestedAnswer).toBe("Noah Isme");
    expect(suggestion.confidence).toBe("high");
    expect(suggestion.status).toBe("ready");
    expect(suggestion.evidence[0]?.sourceType).toBe("profile");
  });

  it("requires explicit confirmation for sensitive suggested fields", () => {
    const [suggestion] = enrichSmartFieldSuggestions(
      [
        {
          id: "field-relocation",
          labelText: "Bersedia ditempatkan di luar kota?",
          normalizedLabel: "bersedia ditempatkan di luar kota",
          category: "relocation",
          answerTarget: baseTarget,
          detectionStrategy: "question_followed_by_blank_row",
          confidence: "medium",
          isSensitive: true
        }
      ],
      profile,
      []
    );

    expect(suggestion.suggestedAnswer).toBe("Open to relocation after review.");
    expect(suggestion.status).toBe("requires_confirmation");
  });

  it("does not paste an entire repeated section into a structured sub-field", () => {
    const [suggestion] = enrichSmartFieldSuggestions(
      [
        {
          id: "field-company",
          labelText: "Nama perusahaan",
          normalizedLabel: "nama perusahaan",
          category: "work_experience",
          answerTarget: baseTarget,
          detectionStrategy: "next_row_empty_cell",
          confidence: "medium",
          isSensitive: false
        }
      ],
      profile,
      [
        {
          sourceType: "cv",
          category: "work_experience",
          summary: "Full CV work history.",
          content: "Company A\nRole A\n\nCompany B\nRole B",
          confidence: "medium"
        }
      ]
    );

    expect(suggestion.suggestedAnswer).toBe("");
    expect(suggestion.confidence).toBe("low");
    expect(suggestion.status).toBe("needs_user_input");
    expect(suggestion.evidence).toEqual([]);
  });
});
