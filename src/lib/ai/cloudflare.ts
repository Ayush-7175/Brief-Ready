import {
  ProviderConfigurationError,
  ProviderExecutionError,
  type AnalysisProvider,
  type ProviderAnalyzeInput,
} from "./types";
import { RawAnalysisProposalSchema, type RawAnalysisProposal } from "@/lib/schema";
import { SYSTEM_PROMPT, buildUserPrompt } from "./prompt";

const DEFAULT_CLOUDFLARE_MODEL = "@cf/meta/llama-3.1-8b-instruct";

export class CloudflareAIAnalysisProvider implements AnalysisProvider {
  readonly name = "Cloudflare Workers AI";
  readonly model: string;
  private readonly apiToken: string | undefined;
  private readonly accountId: string | undefined;

  constructor(options?: {
    apiToken?: string;
    accountId?: string;
    model?: string;
  }) {
    this.apiToken = options?.apiToken ?? process.env.CLOUDFLARE_API_TOKEN;
    this.accountId = options?.accountId ?? process.env.CLOUDFLARE_ACCOUNT_ID;
    const configuredModel =
      options?.model ?? process.env.CLOUDFLARE_AI_MODEL;
    this.model =
      configuredModel && configuredModel.trim().length > 0
        ? configuredModel.trim()
        : DEFAULT_CLOUDFLARE_MODEL;
  }

  isConfigured(): boolean {
    return Boolean(
      this.apiToken && this.apiToken.trim().length > 0 &&
      this.accountId && this.accountId.trim().length > 0
    );
  }

  async analyze(input: ProviderAnalyzeInput): Promise<RawAnalysisProposal> {
    if (!this.isConfigured()) {
      throw new ProviderConfigurationError(
        "Cloudflare Workers AI is not configured. Add CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID to .env.local."
      );
    }

    const url = `https://api.cloudflare.com/client/v4/accounts/${this.accountId}/ai/run/${this.model}`;

    let content: string | null = null;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: buildUserPrompt(input) },
          ],
          temperature: 0.1,
          max_tokens: 1500,
        }),
      });

      const json = await response.json();

      if (!response.ok || !json.success) {
        const status = response.status;
        const message =
          json.errors?.[0]?.message ??
          json.error ??
          `Cloudflare Workers AI request failed (${status})`;
        if (status === 401 || status === 403) {
          throw new ProviderExecutionError(message, 401);
        }
        if (status === 429) {
          throw new ProviderExecutionError(message, 429);
        }
        throw new ProviderExecutionError(message, 502);
      }

      const rawContent = json.result?.response;
      if (typeof rawContent === "string") {
        content = rawContent;
      } else if (rawContent && typeof rawContent === "object") {
        // Cloudflare Workers AI sometimes returns a pre-parsed JSON object
        content = JSON.stringify(rawContent);
      } else {
        content = null;
      }
    } catch (error) {
      if (error instanceof ProviderExecutionError) throw error;
      throw new ProviderExecutionError(
        "Could not reach Cloudflare Workers AI. Check your network and credentials.",
        502
      );
    }

    if (!content) {
      throw new ProviderExecutionError(
        "Cloudflare Workers AI returned an empty response. Please try again.",
        502
      );
    }

    const parsedJson = extractJsonFromResponse(content);

    const validated = RawAnalysisProposalSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new ProviderExecutionError(
        "AI response did not match the expected structured format. Please try again.",
        502
      );
    }

    return validated.data;
  }
}

/**
 * Extracts a JSON value from a response that may contain markdown headers,
 * ```json fences, or mixed text. Tries multiple strategies in order.
 */
function extractJsonFromResponse(content: string): unknown {
  let cleaned = content
    .replace(/```json\s*/gi, "")
    .replace(/```\s*$/gi, "")
    .trim();

  // Strategy 1: parse the entire cleaned response as JSON
  try {
    return JSON.parse(cleaned);
  } catch {
    // fall through
  }

  // Strategy 2: find the first balanced { ... } block and try to parse it
  const objectBlocks = findBalancedBlocks(cleaned, "{", "}");
  for (const block of objectBlocks) {
    try {
      return JSON.parse(block);
    } catch {
      // try next block
    }
  }

  // Strategy 3: find the first balanced [ ... ] block and try to parse it
  const arrayBlocks = findBalancedBlocks(cleaned, "[", "]");
  for (const block of arrayBlocks) {
    try {
      return JSON.parse(block);
    } catch {
      // try next block
    }
  }

  throw new ProviderExecutionError(
    "AI response was not valid JSON. Please try analyzing again.",
    502
  );
}

/**
 * Finds all balanced delimiter blocks in a string, e.g. all {...} or [...]
 * sections, accounting for nested delimiters and strings.
 */
function findBalancedBlocks(
  text: string,
  open: string,
  close: string
): string[] {
  const blocks: string[] = [];
  let depth = 0;
  let start = -1;
  inString: for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    // Track string boundaries to avoid counting delimiters inside strings
    if (ch === '"') {
      // find end of string
      let j = i + 1;
      while (j < text.length) {
        if (text[j] === "\\") {
          j += 2;
          continue;
        }
        if (text[j] === '"') break;
        j += 1;
      }
      i = j;
      continue inString;
    }

    if (ch === open) {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === close) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        blocks.push(text.slice(start, i + 1));
        start = -1;
      }
    }
  }
  return blocks;
}
