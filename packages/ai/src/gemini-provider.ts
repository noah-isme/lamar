import type { AnswerEvidence, KnowledgeItem, QuestionCategory } from "@lamar/core";
import { isSensitiveCategory } from "@lamar/core";
import { z } from "zod";
import { AiProviderError } from "./errors";
import type {
  AiProvider,
  ClassifyQuestionInput,
  ExtractCvFactsInput,
  ExtractCvFactsResult,
  GenerateAnswerInput,
  GenerateAnswerResult
} from "./provider";

type GeminiFetch = typeof fetch;

type GeminiProviderOptions = {
  apiKey: string;
  model?: string;
  fetch?: GeminiFetch;
};

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";
const GEMINI_INTERACTIONS_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";

const questionCategories = [
  "personal_data",
  "education",
  "work_experience",
  "project_experience",
  "technical_skill",
  "availability",
  "salary_expectation",
  "relocation",
  "current_employment",
  "contract_status",
  "part_time_work",
  "legal_history",
  "health_history",
  "company_history",
  "motivation",
  "strength_weakness",
  "reference_contact",
  "other"
] as const satisfies readonly QuestionCategory[];

const answerEvidenceSchema = z.object({
  sourceType: z.enum(["profile", "cv", "answer_bank", "job_description", "manual"]),
  sourceId: z.string().optional(),
  summary: z.string().min(1)
});

const generateAnswerResultSchema = z.object({
  answer: z.string(),
  confidence: z.enum(["high", "medium", "low"]),
  requiresUserReview: z.boolean(),
  evidence: z.array(answerEvidenceSchema)
});

const extractedCvFactsSchema = z.object({
  personal: z.object({
    fullName: z.string(),
    headline: z.string(),
    email: z.string(),
    phone: z.string(),
    address: z.string()
  }),
  education: z.array(
    z.object({
      institution: z.string(),
      degree: z.string(),
      major: z.string(),
      startYear: z.string(),
      endYear: z.string()
    })
  ),
  experiences: z.array(
    z.object({
      company: z.string(),
      role: z.string(),
      description: z.string(),
      startDate: z.string(),
      endDate: z.string()
    })
  ),
  projects: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      techStack: z.string(),
      role: z.string()
    })
  ),
  skills: z.array(
    z.object({
      name: z.string(),
      category: z.string()
    })
  ),
  warnings: z.array(z.string()),
  sourceSummary: z.string()
});

const classifyQuestionResultSchema = z.object({
  category: z.enum(questionCategories)
});

const geminiResponseSchema = z.object({
  output_text: z.string().optional(),
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z.array(
              z.object({
                text: z.string().optional()
              })
            )
          })
          .optional()
      })
    )
    .optional()
});

const schemaType = {
  object: "object",
  array: "array",
  string: "string",
  boolean: "boolean"
} as const;

const cvFactsResponseSchema = {
  type: schemaType.object,
  properties: {
    personal: {
      type: schemaType.object,
      properties: {
        fullName: { type: schemaType.string },
        headline: { type: schemaType.string },
        email: { type: schemaType.string },
        phone: { type: schemaType.string },
        address: { type: schemaType.string }
      },
      required: ["fullName", "headline", "email", "phone", "address"]
    },
    education: {
      type: schemaType.array,
      items: {
        type: schemaType.object,
        properties: {
          institution: { type: schemaType.string },
          degree: { type: schemaType.string },
          major: { type: schemaType.string },
          startYear: { type: schemaType.string },
          endYear: { type: schemaType.string }
        },
        required: ["institution", "degree", "major", "startYear", "endYear"]
      }
    },
    experiences: {
      type: schemaType.array,
      items: {
        type: schemaType.object,
        properties: {
          company: { type: schemaType.string },
          role: { type: schemaType.string },
          description: { type: schemaType.string },
          startDate: { type: schemaType.string },
          endDate: { type: schemaType.string }
        },
        required: ["company", "role", "description", "startDate", "endDate"]
      }
    },
    projects: {
      type: schemaType.array,
      items: {
        type: schemaType.object,
        properties: {
          name: { type: schemaType.string },
          description: { type: schemaType.string },
          techStack: { type: schemaType.string },
          role: { type: schemaType.string }
        },
        required: ["name", "description", "techStack", "role"]
      }
    },
    skills: {
      type: schemaType.array,
      items: {
        type: schemaType.object,
        properties: {
          name: { type: schemaType.string },
          category: { type: schemaType.string }
        },
        required: ["name", "category"]
      }
    },
    warnings: {
      type: schemaType.array,
      items: { type: schemaType.string }
    },
    sourceSummary: { type: schemaType.string }
  },
  required: ["personal", "education", "experiences", "projects", "skills", "warnings", "sourceSummary"]
} as const;

const answerResponseSchema = {
  type: schemaType.object,
  properties: {
    answer: { type: schemaType.string },
    confidence: { type: schemaType.string, enum: ["high", "medium", "low"] },
    requiresUserReview: { type: schemaType.boolean },
    evidence: {
      type: schemaType.array,
      items: {
        type: schemaType.object,
        properties: {
          sourceType: { type: schemaType.string, enum: ["profile", "cv", "answer_bank", "job_description", "manual"] },
          sourceId: { type: schemaType.string },
          summary: { type: schemaType.string }
        },
        required: ["sourceType", "summary"]
      }
    }
  },
  required: ["answer", "confidence", "requiresUserReview", "evidence"]
} as const;

const classifyResponseSchema = {
  type: schemaType.object,
  properties: {
    category: { type: schemaType.string, enum: [...questionCategories] }
  },
  required: ["category"]
} as const;

function evidenceFromKnowledge(item: KnowledgeItem): AnswerEvidence {
  return {
    sourceType: item.sourceType,
    sourceId: item.sourceId,
    summary: item.summary
  };
}

function safeParseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new AiProviderError("Gemini returned invalid JSON.", "invalid_response", error);
  }
}

function buildJsonPrompt(instruction: string, payload: unknown) {
  return `${instruction}

Return only valid JSON that matches the requested schema.

Input:
${JSON.stringify(payload, null, 2)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function requiredKeysFromSchema(schema: unknown) {
  if (!isRecord(schema) || !Array.isArray(schema.required)) {
    return [];
  }

  return schema.required.filter((key): key is string => typeof key === "string");
}

function findObjectWithRequiredKeys(value: unknown, requiredKeys: string[], depth = 0): unknown {
  if (requiredKeys.length === 0 || depth > 8) {
    return null;
  }

  if (isRecord(value)) {
    if (requiredKeys.every((key) => key in value)) {
      return value;
    }

    for (const nestedValue of Object.values(value)) {
      const nestedResult = findObjectWithRequiredKeys(nestedValue, requiredKeys, depth + 1);
      if (nestedResult) {
        return nestedResult;
      }
    }
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const nestedResult = findObjectWithRequiredKeys(item, requiredKeys, depth + 1);
      if (nestedResult) {
        return nestedResult;
      }
    }
  }

  return null;
}

function findJsonText(value: unknown, depth = 0): string | null {
  if (depth > 8) {
    return null;
  }

  if (typeof value === "string" && isPotentialJsonText(value)) {
    return value;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const text = findJsonText(item, depth + 1);
      if (text) {
        return text;
      }
    }
  }

  if (!isRecord(value)) {
    return null;
  }

  for (const key of ["output_text", "text", "content", "output"]) {
    const text = findJsonText(value[key], depth + 1);
    if (text) {
      return text;
    }
  }

  for (const key of ["candidates", "outputs", "choices", "parts", "response", "result", "data", "message"]) {
    const text = findJsonText(value[key], depth + 1);
    if (text) {
      return text;
    }
  }

  for (const nestedValue of Object.values(value)) {
    const text = findJsonText(nestedValue, depth + 1);
    if (text) {
      return text;
    }
  }

  return null;
}

function isPotentialJsonText(value: string) {
  const trimmed = value.trim();
  return trimmed.startsWith("{") || trimmed.startsWith("[") || trimmed.startsWith("```");
}

function parseJsonText(text: string) {
  const trimmed = text.trim();
  const fencedJson = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return safeParseJson(fencedJson?.[1] ?? trimmed);
}

function describePayloadShape(value: unknown, depth = 0): string {
  if (depth > 2) {
    return "...";
  }

  if (Array.isArray(value)) {
    return `[${value.length}${value.length > 0 ? `:${describePayloadShape(value[0], depth + 1)}` : ""}]`;
  }

  if (isRecord(value)) {
    const entries = Object.entries(value)
      .slice(0, 8)
      .map(([key, nestedValue]) => `${key}:${describePayloadShape(nestedValue, depth + 1)}`);
    return `{${entries.join(",")}}`;
  }

  return typeof value;
}

export class GeminiAiProvider implements AiProvider {
  readonly name = "gemini";

  private readonly apiKey: string;
  private readonly model: string;
  private readonly fetchImpl: GeminiFetch;

  constructor(options: GeminiProviderOptions) {
    this.apiKey = options.apiKey;
    this.model = options.model ?? DEFAULT_GEMINI_MODEL;
    this.fetchImpl = options.fetch ?? fetch;
  }

  async generateAnswer(input: GenerateAnswerInput): Promise<GenerateAnswerResult> {
    if (input.context.length === 0) {
      return {
        answer: "NEEDS_USER_INPUT",
        confidence: "low",
        requiresUserReview: true,
        evidence: []
      };
    }

    const result = await this.generateStructuredJson({
      prompt: buildJsonPrompt(
        [
          "You are an application form answer assistant.",
          "Generate a concise, professional, truthful answer for a job application form.",
          "Use only the provided context items. Do not invent personal facts.",
          "If the context is insufficient, set answer to NEEDS_USER_INPUT and confidence to low.",
          "For sensitive questions, require user review.",
          input.instruction
        ].join("\n"),
        {
          question: input.question,
          category: input.category,
          language: input.language ?? "en",
          sensitive: isSensitiveCategory(input.category),
          context: input.context.map((item) => ({
            sourceType: item.sourceType,
            sourceId: item.sourceId,
            summary: item.summary,
            content: item.content,
            confidence: item.confidence
          }))
        }
      ),
      schema: answerResponseSchema
    });

    const parsed = generateAnswerResultSchema.parse(result);

    if (parsed.answer.trim() === "NEEDS_USER_INPUT") {
      return {
        ...parsed,
        confidence: "low",
        requiresUserReview: true,
        evidence: []
      };
    }

    return {
      ...parsed,
      requiresUserReview: parsed.requiresUserReview || isSensitiveCategory(input.category),
      evidence: parsed.evidence.length > 0 ? parsed.evidence : input.context.map(evidenceFromKnowledge)
    };
  }

  async extractCvFacts(input: ExtractCvFactsInput): Promise<ExtractCvFactsResult> {
    const result = await this.generateStructuredJson({
      prompt: buildJsonPrompt(
        [
          "Extract structured applicant facts from the provided CV text.",
          "Use only facts explicitly present in the CV.",
          "Do not infer sensitive personal data.",
          "Use empty strings or empty arrays when a field is missing.",
          "Add warnings for important missing or ambiguous fields."
        ].join("\n"),
        {
          rawText: input.rawText
        }
      ),
      schema: cvFactsResponseSchema
    });

    return {
      facts: extractedCvFactsSchema.parse(result)
    };
  }

  async classifyQuestion(input: ClassifyQuestionInput) {
    const result = await this.generateStructuredJson({
      prompt: buildJsonPrompt(
        [
          "Classify the job application question into exactly one known category.",
          "Return other only when no category fits."
        ].join("\n"),
        {
          question: input.question,
          categories: questionCategories
        }
      ),
      schema: classifyResponseSchema
    });

    return classifyQuestionResultSchema.parse(result);
  }

  private async generateStructuredJson(input: { prompt: string; schema: unknown }) {
    let response: Response;
    try {
      response = await this.fetchWithRetry(input);
    } catch (error) {
      throw new AiProviderError("Gemini request failed. Check network access and provider configuration.", "network_error", error);
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new AiProviderError(
        `Gemini provider error (${response.status}). ${detail ? "Provider returned an error response." : "No response details were available."}`,
        "provider_error",
        detail
      );
    }

    const payload = await response.json();
    const requiredKeys = requiredKeysFromSchema(input.schema);
    const directStructuredOutput = findObjectWithRequiredKeys(payload, requiredKeys);
    if (directStructuredOutput) {
      return directStructuredOutput;
    }

    const wrappedPayload = geminiResponseSchema.safeParse(payload);
    const hasWrappedOutput = wrappedPayload.success && isRecord(payload) && ("output_text" in payload || "candidates" in payload);

    if (hasWrappedOutput) {
      const text = wrappedPayload.data.output_text?.trim()
        ? wrappedPayload.data.output_text
        : wrappedPayload.data.candidates?.[0]?.content?.parts
        .map((part) => part.text)
        .find((partText): partText is string => Boolean(partText?.trim()));

      if (text) {
        const parsedText = parseJsonText(text);
        return findObjectWithRequiredKeys(parsedText, requiredKeys) ?? parsedText;
      }
    }

    const text = findJsonText(payload);
    if (text) {
      const parsedText = parseJsonText(text);
      return findObjectWithRequiredKeys(parsedText, requiredKeys) ?? parsedText;
    }

    throw new AiProviderError(`Gemini returned an empty model output. Response shape: ${describePayloadShape(payload)}`, "empty_output", payload);
  }

  private async fetchWithRetry(input: { prompt: string; schema: unknown }) {
    let lastError: unknown;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await this.fetchImpl(GEMINI_INTERACTIONS_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.apiKey
          },
          body: JSON.stringify({
            model: this.model,
            input: input.prompt,
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: input.schema
            }
          })
        });

        if (response.ok || !isRetryableProviderStatus(response.status) || attempt === 2) {
          return response;
        }

        await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)));
      } catch (error) {
        lastError = error;
        if (attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)));
        }
      }
    }

    throw lastError;
  }
}

function isRetryableProviderStatus(status: number) {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

export { DEFAULT_GEMINI_MODEL };
