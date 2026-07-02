export type AiProviderErrorCode =
  | "missing_config"
  | "invalid_config"
  | "empty_output"
  | "invalid_response"
  | "network_error"
  | "provider_error";

export class AiProviderError extends Error {
  constructor(
    message: string,
    readonly code: AiProviderErrorCode,
    readonly cause?: unknown
  ) {
    super(message);
    this.name = "AiProviderError";
  }
}
