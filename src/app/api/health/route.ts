import { NextResponse } from "next/server";
import { getAnalysisProvider } from "@/lib/ai";

export const runtime = "nodejs";

export async function GET() {
  const provider = getAnalysisProvider();
  return NextResponse.json({
    provider: provider.name,
    model: provider.model,
    configured: provider.isConfigured(),
  });
}
