import type { AnalyzeRequestPayload, RawAnalysisProposal } from "@/lib/schema";

export interface ProviderAnalyzeInput {
  originalRequest: string;
  clarifications: AnalyzeRequestPayload["clarifications"];
}

export interface AnalysisProvider {
  readonly name: string;
  readonly model: string;
  isConfigured(): boolean;
  analyze(input: ProviderAnalyzeInput): Promise<RawAnalysisProposal>;
}

export class ProviderConfigurationError extends Error {
  readonly code = "PROVIDER_NOT_CONFIGURED";
  constructor(message: string) {
    super(message);
    this.name = "ProviderConfigurationError";
  }
}

export class ProviderExecutionError extends Error {
  readonly code = "PROVIDER_ERROR";
  constructor(message: string, public readonly statusCode = 502) {
    super(message);
    this.name = "ProviderExecutionError";
  }
}
