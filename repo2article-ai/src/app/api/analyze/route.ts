import { NextRequest, NextResponse } from "next/server";
import { isValidGitHubUrl } from "@/lib/utils";
import { runAnalysis } from "@/lib/analysis/orchestrator";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { repositoryUrl, mock } = body as {
      repositoryUrl?: string;
      mock?: boolean;
    };

    if (!repositoryUrl || typeof repositoryUrl !== "string") {
      return NextResponse.json(
        { error: "repositoryUrl is required" },
        { status: 400 }
      );
    }

    if (!mock && !isValidGitHubUrl(repositoryUrl)) {
      return NextResponse.json(
        { error: "Invalid GitHub repository URL" },
        { status: 400 }
      );
    }

    const token = process.env.GITHUB_TOKEN;
    const job = await runAnalysis(repositoryUrl, {
      token,
      mock: Boolean(mock) || process.env.DEMO_MODE === "true",
    });

    return NextResponse.json({ job });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
