import { NextRequest, NextResponse } from "next/server";
import { isValidGitHubUrl, normalizeGitHubUrl } from "@/lib/utils";
import { checkRateLimit, getClientKey } from "@/lib/security";
import { runAnalysis } from "@/lib/analysis/orchestrator";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const clientKey = getClientKey(req.headers);
    const rate = checkRateLimit(`analyze:${clientKey}`, {
      maxRequests: 20,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many analysis requests. Please wait a moment and try again." },
        {
          status: 429,
          headers: { "Retry-After": String(Math.ceil(rate.retryAfterMs / 1000)) },
        }
      );
    }

    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
    }

    const { repositoryUrl, mock, forceReanalyze } = rawBody as {
      repositoryUrl?: unknown;
      mock?: unknown;
      forceReanalyze?: unknown;
    };

    const useMock = Boolean(mock) || process.env.DEMO_MODE === "true";

    if (!repositoryUrl || typeof repositoryUrl !== "string") {
      return NextResponse.json(
        { error: "repositoryUrl is required" },
        { status: 400 }
      );
    }

    const trimmed = repositoryUrl.trim();
    if (!trimmed || trimmed.length > 300) {
      return NextResponse.json(
        { error: "Invalid repositoryUrl length" },
        { status: 400 }
      );
    }

    if (!isValidGitHubUrl(trimmed)) {
      return NextResponse.json(
        { error: "Invalid GitHub repository URL. Use https://github.com/owner/repo" },
        { status: 400 }
      );
    }

    const safeUrl = normalizeGitHubUrl(trimmed);
    if (!safeUrl) {
      return NextResponse.json(
        { error: "Invalid GitHub repository URL. Use https://github.com/owner/repo" },
        { status: 400 }
      );
    }

    const token = process.env.GITHUB_TOKEN || undefined;
    const isServerless = Boolean(process.env.VERCEL);
    const job = await runAnalysis(safeUrl, {
      token,
      mock: useMock,
      forceReanalyze: Boolean(forceReanalyze),
      awaitCompletion: isServerless,
    });

    const status = job.status === "COMPLETED" ? 200 : job.status === "FAILED" ? 500 : 202;
    return NextResponse.json({ job }, { status });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
