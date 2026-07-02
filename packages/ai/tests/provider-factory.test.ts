import { describe, expect, it, vi } from "vitest";
import { AiProviderError, GeminiAiProvider, MockAiProvider, createAiProvider, getAiProviderStatus } from "../src";

describe("AI provider factory", () => {
  it("defaults to the mock provider", () => {
    expect(createAiProvider({ provider: "" })).toBeInstanceOf(MockAiProvider);
    expect(getAiProviderStatus({ provider: "" })).toMatchObject({
      provider: "mock",
      configured: true,
      missing: []
    });
  });

  it("selects Gemini when configured", () => {
    const fetchMock = vi.fn() as unknown as typeof fetch;
    const provider = createAiProvider({
      provider: "gemini",
      geminiApiKey: "test-key",
      fetch: fetchMock
    });

    expect(provider).toBeInstanceOf(GeminiAiProvider);
    expect(getAiProviderStatus({ provider: "gemini", geminiApiKey: "test-key" })).toMatchObject({
      provider: "gemini",
      configured: true,
      missing: []
    });
  });

  it("reports missing Gemini API key", () => {
    expect(getAiProviderStatus({ provider: "gemini", geminiApiKey: "" })).toMatchObject({
      provider: "gemini",
      configured: false,
      missing: ["GEMINI_API_KEY"]
    });

    expect(() =>
      createAiProvider({
        provider: "gemini",
        geminiApiKey: ""
      })
    ).toThrow(AiProviderError);
  });
});
