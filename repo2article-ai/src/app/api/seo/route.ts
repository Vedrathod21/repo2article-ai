import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientKey } from "@/lib/security";
import { enrichKeywordsWithProvider, getSeoProviderStatus } from "@/lib/seo/provider";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ provider: getSeoProviderStatus() });
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(`seo:${getClientKey(req.headers)}`, {
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many SEO enrichment requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rate.retryAfterMs / 1000)) } }
    );
  }

  const body = await req.json().catch(() => null);
  const keywords = Array.isArray((body as { keywords?: unknown })?.keywords)
    ? ((body as { keywords: unknown[] }).keywords).filter((k): k is string => typeof k === "string")
    : [];

  if (!keywords.length) {
    return NextResponse.json({ error: "Provide a non-empty keywords array." }, { status: 400 });
  }

  const outcome = await enrichKeywordsWithProvider(keywords);
  return NextResponse.json(outcome);
}
