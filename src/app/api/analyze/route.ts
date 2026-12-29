import { NextResponse } from "next/server";
import {
  getAnalysisProvider,
  ProviderConfigurationError,
  ProviderExecutionError,
} from "@/lib/ai";
import { validateAnalysisProposal } from "@/lib/evidence";
import { AnalyzeRequestSchema } from "@/lib/schema";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid request payload.";
    return NextResponse.json(
      { error: firstIssue, code: "VALIDATION_ERROR" },
      { status: 400 }
    );
  }

  const provider = getAnalysisProvider();
  if (!provider.isConfigured()) {
    return NextResponse.json(
      {
        error:
          `${provider.name} is not configured. Add the required credentials to .env.local to run live analysis, or use the clearly labeled offline sample preview.`,
        code: "PROVIDER_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    const rawProposal = await provider.analyze({
      originalRequest: parsed.data.requestText,
      clarifications: parsed.data.clarifications,
    });

    // Deterministic independent validation against the untouched original request.
    const analysis = validateAnalysisProposal(parsed.data.requestText, rawProposal, {
      name: provider.name,
      model: provider.model,
      analyzedAt: new Date().toISOString(),
      mode: "live",
    });

    return NextResponse.json({ analysis }, { status: 200 });
  } catch (error) {
    if (error instanceof ProviderConfigurationError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 503 }
      );
    }
    if (error instanceof ProviderExecutionError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      {
        error: "Unexpected error while analyzing the request.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
