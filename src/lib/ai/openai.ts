import OpenAI from "openai";
import { RawAnalysisProposalSchema, type RawAnalysisProposal } from "@/lib/schema";
import { buildUserPrompt, SYSTEM_PROMPT } from "./prompt";
import {
  ProviderConfigurationError,
  ProviderExecutionError,
  type AnalysisProvider,
  type ProviderAnalyzeInput,
} from "./types";

const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

export class OpenAIAnalysisProvider implements AnalysisProvider {
  readonly name = "OpenAI";
  readonly model: string;
  private readonly apiKey: string | undefined;

  constructor(options?: { apiKey?: string; model?: string }) {
    this.apiKey = options?.apiKey ?? process.env.OPENAI_API_KEY;
    const configuredModel = options?.model ?? process.env.OPENAI_MODEL;
    this.model =
      configuredModel && configuredModel.trim().length > 0
        ? configuredModel.trim()
        : DEFAULT_OPENAI_MODEL;
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  async analyze(input: ProviderAnalyzeInput): Promise<RawAnalysisProposal> {
    if (!this.isConfigured() || !this.apiKey) {
      throw new ProviderConfigurationError(
        "OpenAI API key is not configured. Add OPENAI_API_KEY to .env.local and restart the server, or preview using a built-in sample fixture."
      );
    }

    const client = new OpenAI({ apiKey: this.apiKey });

    let content: string | null = null;
    try {
      const completion = await client.chat.completions.create({
        model: this.model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: buildUserPrompt(input) },
        ],
      });
      content = completion.choices[0]?.message?.content ?? null;
    } catch (error) {
      if (error instanceof OpenAI.APIError) {
        if (error.status === 401) {
          throw new ProviderExecutionError(
            "OpenAI rejected the API key (401). Check OPENAI_API_KEY in .env.local.",
            401
          );
        }
        if (error.status === 429) {
          throw new ProviderExecutionError(
            "OpenAI rate limit or quota exceeded (429). Wait a moment and try again.",
            429
          );
        }
        throw new ProviderExecutionError(
          `OpenAI request failed (${error.status ?? "unknown"}): ${error.message}`,
          502
        );
      }
      throw new ProviderExecutionError(
        "Could not reach the OpenAI API. Check your network connection and try again.",
        502
      );
    }

    if (!content) {
      throw new ProviderExecutionError(
        "OpenAI returned an empty response. Please try analyzing again.",
        502
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(content);
    } catch {
      throw new ProviderExecutionError(
        "AI response was not valid JSON. Please try analyzing again.",
        502
      );
    }

    const validated = RawAnalysisProposalSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new ProviderExecutionError(
        "AI response did not match the expected structured format. Please try analyzing again.",
        502
      );
    }

    return validated.data;
  }
}
