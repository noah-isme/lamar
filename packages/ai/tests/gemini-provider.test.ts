import { describe, expect, it, vi } from "vitest";
import { AiProviderError, GeminiAiProvider } from "../src";

function geminiResponse(payload: unknown) {
  return {
    output_text: typeof payload === "string" ? payload : JSON.stringify(payload)
  };
}

function jsonResponse(payload: unknown, init?: ResponseInit) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "Content-Type": "application/json"
    },
    ...init
  });
}

describe("GeminiAiProvider", () => {
  it("parses valid structured CV facts", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        geminiResponse({
          personal: {
            fullName: "Jane Applicant",
            headline: "Frontend Developer",
            email: "jane@example.com",
            phone: "+62 812 3456 7890",
            address: ""
          },
          education: [],
          experiences: [],
          projects: [],
          skills: [
            {
              name: "TypeScript",
              category: "Technical"
            }
          ],
          warnings: [],
          sourceSummary: "Extracted from CV text."
        })
      )
    ) as unknown as typeof fetch;
    const provider = new GeminiAiProvider({
      apiKey: "test-key",
      fetch: fetchMock
    });

    const result = await provider.extractCvFacts({
      rawText: "Jane Applicant\nFrontend Developer\njane@example.com\nSkills: TypeScript"
    });

    expect(result.facts.personal).toMatchObject({
      fullName: "Jane Applicant",
      email: "jane@example.com"
    });
    expect(result.facts.skills).toEqual([
      {
        name: "TypeScript",
        category: "Technical"
      }
    ]);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining('"response_format"')
      })
    );
  });

  it("parses direct REST structured JSON responses", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        personal: {
          fullName: "Jane Applicant",
          headline: "Frontend Developer",
          email: "jane@example.com",
          phone: "+62 812 3456 7890",
          address: ""
        },
        education: [],
        experiences: [],
        projects: [],
        skills: [
          {
            name: "TypeScript",
            category: "Technical"
          }
        ],
        warnings: [],
        sourceSummary: "Extracted from CV text."
      })
    ) as unknown as typeof fetch;
    const provider = new GeminiAiProvider({
      apiKey: "test-key",
      fetch: fetchMock
    });

    const result = await provider.extractCvFacts({
      rawText: "Jane Applicant\nFrontend Developer\njane@example.com\nSkills: TypeScript"
    });

    expect(result.facts.personal.fullName).toBe("Jane Applicant");
    expect(result.facts.skills).toEqual([
      {
        name: "TypeScript",
        category: "Technical"
      }
    ]);
  });

  it("parses nested REST structured JSON responses", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        response: {
          output: {
            personal: {
              fullName: "Jane Applicant",
              headline: "Frontend Developer",
              email: "jane@example.com",
              phone: "+62 812 3456 7890",
              address: ""
            },
            education: [],
            experiences: [],
            projects: [],
            skills: [
              {
                name: "TypeScript",
                category: "Technical"
              }
            ],
            warnings: [],
            sourceSummary: "Extracted from CV text."
          }
        }
      })
    ) as unknown as typeof fetch;
    const provider = new GeminiAiProvider({
      apiKey: "test-key",
      fetch: fetchMock
    });

    const result = await provider.extractCvFacts({
      rawText: "Jane Applicant\nFrontend Developer\njane@example.com\nSkills: TypeScript"
    });

    expect(result.facts.personal.fullName).toBe("Jane Applicant");
  });

  it("parses alternate candidate text wrappers", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        candidates: [
          {
            parts: [
              {
                text: JSON.stringify({
                  personal: {
                    fullName: "Jane Applicant",
                    headline: "Frontend Developer",
                    email: "jane@example.com",
                    phone: "+62 812 3456 7890",
                    address: ""
                  },
                  education: [],
                  experiences: [],
                  projects: [],
                  skills: [],
                  warnings: [],
                  sourceSummary: "Extracted from CV text."
                })
              }
            ]
          }
        ]
      })
    ) as unknown as typeof fetch;
    const provider = new GeminiAiProvider({
      apiKey: "test-key",
      fetch: fetchMock
    });

    const result = await provider.extractCvFacts({
      rawText: "Jane Applicant\nFrontend Developer\njane@example.com"
    });

    expect(result.facts.personal.email).toBe("jane@example.com");
  });

  it("parses JSON text nested in interaction steps", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        id: "interaction-test",
        status: "completed",
        steps: [
          {
            type: "reasoning"
          },
          {
            type: "message",
            content: [
              {
                text: JSON.stringify({
                  personal: {
                    fullName: "Jane Applicant",
                    headline: "Frontend Developer",
                    email: "jane@example.com",
                    phone: "+62 812 3456 7890",
                    address: ""
                  },
                  education: [],
                  experiences: [],
                  projects: [],
                  skills: [],
                  warnings: [],
                  sourceSummary: "Extracted from CV text."
                })
              }
            ]
          }
        ]
      })
    ) as unknown as typeof fetch;
    const provider = new GeminiAiProvider({
      apiKey: "test-key",
      fetch: fetchMock
    });

    const result = await provider.extractCvFacts({
      rawText: "Jane Applicant\nFrontend Developer\njane@example.com"
    });

    expect(result.facts.personal.fullName).toBe("Jane Applicant");
  });

  it("rejects invalid JSON", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(geminiResponse("{not valid json"))) as unknown as typeof fetch;
    const provider = new GeminiAiProvider({
      apiKey: "test-key",
      fetch: fetchMock
    });

    await expect(
      provider.extractCvFacts({
        rawText: "Jane Applicant"
      })
    ).rejects.toMatchObject({
      code: "invalid_response"
    } satisfies Partial<AiProviderError>);
  });

  it("maps provider failures to actionable errors", async () => {
    const fetchMock = vi.fn(async () =>
      new Response("quota exceeded", {
        status: 429
      })
    ) as unknown as typeof fetch;
    const provider = new GeminiAiProvider({
      apiKey: "test-key",
      fetch: fetchMock
    });

    await expect(
      provider.extractCvFacts({
        rawText: "Jane Applicant"
      })
    ).rejects.toMatchObject({
      code: "provider_error"
    } satisfies Partial<AiProviderError>);
  });

  it("retries transient network failures", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("socket closed"))
      .mockResolvedValueOnce(
        jsonResponse(
          geminiResponse({
            personal: {
              fullName: "Jane Applicant",
              headline: "Frontend Developer",
              email: "jane@example.com",
              phone: "+62 812 3456 7890",
              address: ""
            },
            education: [],
            experiences: [],
            projects: [],
            skills: [],
            warnings: [],
            sourceSummary: "Extracted from CV text."
          })
        )
      ) as unknown as typeof fetch;
    const provider = new GeminiAiProvider({
      apiKey: "test-key",
      fetch: fetchMock
    });

    const result = await provider.extractCvFacts({
      rawText: "Jane Applicant"
    });

    expect(result.facts.personal.fullName).toBe("Jane Applicant");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retries transient provider 5xx failures", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("temporary provider failure", {
          status: 500
        })
      )
      .mockResolvedValueOnce(
        jsonResponse(
          geminiResponse({
            personal: {
              fullName: "Jane Applicant",
              headline: "Frontend Developer",
              email: "jane@example.com",
              phone: "+62 812 3456 7890",
              address: ""
            },
            education: [],
            experiences: [],
            projects: [],
            skills: [],
            warnings: [],
            sourceSummary: "Extracted from CV text."
          })
        )
      ) as unknown as typeof fetch;
    const provider = new GeminiAiProvider({
      apiKey: "test-key",
      fetch: fetchMock
    });

    const result = await provider.extractCvFacts({
      rawText: "Jane Applicant"
    });

    expect(result.facts.personal.fullName).toBe("Jane Applicant");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns low-confidence needs-user-input without evidence", async () => {
    const fetchMock = vi.fn() as unknown as typeof fetch;
    const provider = new GeminiAiProvider({
      apiKey: "test-key",
      fetch: fetchMock
    });

    const result = await provider.generateAnswer({
      question: "Are you currently bound by a contract?",
      category: "contract_status",
      context: [],
      instruction: "Use only provided context."
    });

    expect(result).toEqual({
      answer: "NEEDS_USER_INPUT",
      confidence: "low",
      requiresUserReview: true,
      evidence: []
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
