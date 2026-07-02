import { AiProviderError } from "./errors";
import { GeminiAiProvider, DEFAULT_GEMINI_MODEL } from "./gemini-provider";
import { MockAiProvider } from "./mock-provider";
import type { AiProvider } from "./provider";

export type AiProviderName = "mock" | "gemini";

export type AiProviderFactoryConfig = {
  provider?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  fetch?: typeof fetch;
};

export type AiProviderStatus = {
  provider: AiProviderName;
  configured: boolean;
  model?: string;
  missing: string[];
};

function envValue(value: string | undefined) {
  return value?.trim() ?? "";
}

export function resolveAiProviderName(provider = process.env.AI_PROVIDER): AiProviderName {
  const normalized = envValue(provider).toLowerCase();

  if (!normalized || normalized === "mock") {
    return "mock";
  }

  if (normalized === "gemini") {
    return "gemini";
  }

  throw new AiProviderError(`Unsupported AI_PROVIDER "${provider}". Supported values are "mock" and "gemini".`, "invalid_config");
}

export function getAiProviderStatus(config: AiProviderFactoryConfig = {}): AiProviderStatus {
  const provider = resolveAiProviderName(config.provider ?? process.env.AI_PROVIDER);

  if (provider === "mock") {
    return {
      provider,
      configured: true,
      missing: []
    };
  }

  const hasGeminiKey = Boolean(envValue(config.geminiApiKey ?? process.env.GEMINI_API_KEY));

  return {
    provider,
    configured: hasGeminiKey,
    model: envValue(config.geminiModel ?? process.env.GEMINI_MODEL) || DEFAULT_GEMINI_MODEL,
    missing: hasGeminiKey ? [] : ["GEMINI_API_KEY"]
  };
}

export function createAiProvider(config: AiProviderFactoryConfig = {}): AiProvider {
  const provider = resolveAiProviderName(config.provider ?? process.env.AI_PROVIDER);

  if (provider === "mock") {
    return new MockAiProvider();
  }

  const apiKey = envValue(config.geminiApiKey ?? process.env.GEMINI_API_KEY);
  if (!apiKey) {
    throw new AiProviderError('AI_PROVIDER="gemini" requires GEMINI_API_KEY to be configured.', "missing_config");
  }

  return new GeminiAiProvider({
    apiKey,
    model: envValue(config.geminiModel ?? process.env.GEMINI_MODEL) || DEFAULT_GEMINI_MODEL,
    fetch: config.fetch
  });
}
