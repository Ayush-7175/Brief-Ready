import { OpenAIAnalysisProvider } from "./openai";
import { CloudflareAIAnalysisProvider } from "./cloudflare";
import type { AnalysisProvider } from "./types";

export {
  ProviderConfigurationError,
  ProviderExecutionError,
  type AnalysisProvider,
  type ProviderAnalyzeInput,
} from "./types";

/**
 * Provider factory keeping AI selection decoupled from API routes and UI.
 * Additional providers (e.g. Gemini, Anthropic) can be registered here later
 * without changing validation or UI logic.
 */
export function getAnalysisProvider(): AnalysisProvider {
  const configured = (process.env.AI_PROVIDER ?? "openai").trim().toLowerCase();

  switch (configured) {
    case "cloudflare":
      return new CloudflareAIAnalysisProvider();
    case "openai":
    default:
      return new OpenAIAnalysisProvider();
  }
}
