import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { CloudflareAIAnalysisProvider } from "../ai/cloudflare";
import {
  ProviderConfigurationError,
  ProviderExecutionError,
} from "../ai/types";

const VALID_PROPOSAL = {
  projectOverview: "Build a website.",
  confirmed: [
    {
      id: "conf-1",
      item: "Website",
      detail: "Only confirmed deliverable.",
      category: "deliverable",
      evidence: "website",
    },
  ],
  unclear: [],
  missing: [
    {
      id: "miss-1",
      item: "Platform",
      reason: "Not specified.",
      risk: "high",
      riskRationale: "Affects stack.",
      question: "What platform?",
    },
  ],
};

const fetchMock = vi.fn();
(globalThis as any).fetch = fetchMock;

const env = {
  CLOUDFLARE_API_TOKEN: "token-123",
  CLOUDFLARE_ACCOUNT_ID: "acct-456",
  CLOUDFLARE_AI_MODEL: "@cf/meta/llama-3.1-8b-instruct",
};

function envWith(overrides: Record<string, string | undefined>) {
  const orig = process.env;
  process.env = { ...orig, ...overrides } as any;
  return () => {
    process.env = orig;
  };
}

describe("CloudflareAIAnalysisProvider", () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is configured when token and account id are set", () => {
    const restore = envWith(env);
    const p = new CloudflareAIAnalysisProvider();
    expect(p.isConfigured()).toBe(true);
    expect(p.name).toBe("Cloudflare Workers AI");
    expect(p.model).toBe("@cf/meta/llama-3.1-8b-instruct");
    restore();
  });

  it("is not configured when token is missing", () => {
    const restore = envWith({ ...env, CLOUDFLARE_API_TOKEN: undefined });
    const p = new CloudflareAIAnalysisProvider();
    expect(p.isConfigured()).toBe(false);
    restore();
  });

  it("is not configured when account id is missing", () => {
    const restore = envWith({ ...env, CLOUDFLARE_ACCOUNT_ID: undefined });
    const p = new CloudflareAIAnalysisProvider();
    expect(p.isConfigured()).toBe(false);
    restore();
  });

  it("throws ProviderConfigurationError when unconfigured", async () => {
    const restore = envWith({ CLOUDFLARE_API_TOKEN: undefined, CLOUDFLARE_ACCOUNT_ID: undefined });
    const p = new CloudflareAIAnalysisProvider();
    await expect(
      p.analyze({ originalRequest: "Build a website.", clarifications: [] })
    ).rejects.toBeInstanceOf(ProviderConfigurationError);
    restore();
  });

  it("returns parsed proposal on success", async () => {
    const restore = envWith(env);
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        result: { response: JSON.stringify(VALID_PROPOSAL) },
      }),
    });
    const p = new CloudflareAIAnalysisProvider();
    const result = await p.analyze({
      originalRequest: "Build a website.",
      clarifications: [],
    });
    expect(result.projectOverview).toBe("Build a website.");
    expect(result.confirmed).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.cloudflare.com/client/v4/accounts/acct-456/ai/run/@cf/meta/llama-3.1-8b-instruct",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer token-123" }),
        body: expect.stringContaining('"max_tokens":3000'),
        signal: expect.anything(),
      })
    );
    restore();
  });

  it("strips ```json fences before parsing", async () => {
    const restore = envWith(env);
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        result: { response: "```json\n" + JSON.stringify(VALID_PROPOSAL) + "\n```" },
      }),
    });
    const p = new CloudflareAIAnalysisProvider();
    const result = await p.analyze({
      originalRequest: "Build a website.",
      clarifications: [],
    });
    expect(result.projectOverview).toBe("Build a website.");
    restore();
  });

  it("throws 502 on invalid JSON", async () => {
    const restore = envWith(env);
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        result: { response: "not json {{{" },
      }),
    });
    const p = new CloudflareAIAnalysisProvider();
    await expect(
      p.analyze({ originalRequest: "Build a website.", clarifications: [] })
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR", statusCode: 502 });
    restore();
  });

  it("throws 502 on schema mismatch", async () => {
    const restore = envWith(env);
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        result: { response: JSON.stringify({ nope: true }) },
      }),
    });
    const p = new CloudflareAIAnalysisProvider();
    await expect(
      p.analyze({ originalRequest: "Build a website.", clarifications: [] })
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR", statusCode: 502 });
    restore();
  });

  it("throws 401 on 401/403", async () => {
    const restore = envWith(env);
    for (const status of [401, 403]) {
      fetchMock.mockResolvedValueOnce({
        ok: false,
        status,
        json: async () => ({ success: false, errors: [{ message: "unauthorized" }] }),
      });
      const p = new CloudflareAIAnalysisProvider();
      await expect(
        p.analyze({ originalRequest: "Build a website.", clarifications: [] })
      ).rejects.toMatchObject({ code: "PROVIDER_ERROR", statusCode: 401 });
    }
    restore();
  });

  it("throws 429 on rate limit", async () => {
    const restore = envWith(env);
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({ success: false, errors: [{ message: "rate limited" }] }),
    });
    const p = new CloudflareAIAnalysisProvider();
    await expect(
      p.analyze({ originalRequest: "Build a website.", clarifications: [] })
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR", statusCode: 429 });
    restore();
  });

  it("throws 502 on 5xx", async () => {
    const restore = envWith(env);
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ success: false, errors: [{ message: "internal" }] }),
    });
    const p = new CloudflareAIAnalysisProvider();
    await expect(
      p.analyze({ originalRequest: "Build a website.", clarifications: [] })
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR", statusCode: 502 });
    restore();
  });

  it("throws 502 on network error", async () => {
    const restore = envWith(env);
    fetchMock.mockRejectedValueOnce(new TypeError("network down"));
    const p = new CloudflareAIAnalysisProvider();
    await expect(
      p.analyze({ originalRequest: "Build a website.", clarifications: [] })
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR", statusCode: 502 });
    restore();
  });

  it("throws 504 when the request times out", async () => {
    fetchMock.mockImplementationOnce(
      (_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const error = new Error("The operation was aborted.");
            error.name = "AbortError";
            reject(error);
          });
        })
    );
    const p = new CloudflareAIAnalysisProvider({
      apiToken: "token-123",
      accountId: "acct-456",
      timeoutMs: 10,
    });
    await expect(
      p.analyze({ originalRequest: "Build a website.", clarifications: [] })
    ).rejects.toMatchObject({
      code: "PROVIDER_ERROR",
      statusCode: 504,
      message: expect.stringContaining("timed out"),
    });
  });

  it("reports non-JSON upstream errors without claiming a network failure", async () => {
    const restore = envWith(env);
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError("Unexpected token < in JSON");
      },
    });
    const p = new CloudflareAIAnalysisProvider();
    await expect(
      p.analyze({ originalRequest: "Build a website.", clarifications: [] })
    ).rejects.toMatchObject({
      code: "PROVIDER_ERROR",
      statusCode: 502,
      message: expect.stringContaining("non-JSON response"),
    });
    restore();
  });
});
