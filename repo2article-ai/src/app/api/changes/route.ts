import { NextRequest, NextResponse } from "next/server";
import { getJob, listJobs } from "@/lib/analysis/orchestrator";
import {
  analyzeGitHubCompare,
  compareAnalysisSnapshots,
} from "@/lib/analysis/change-intelligence";
import { compareCommits, fetchRecentCommits } from "@/lib/analysis/github";
import { checkRateLimit, getClientKey } from "@/lib/security";
import { isValidGitHubUrl, parseGitHubUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const repoUrl = req.nextUrl.searchParams.get("repositoryUrl") || "";
  const token = process.env.GITHUB_TOKEN || undefined;

  if (!repoUrl) {
    const completed = listJobs().filter((j) => j.status === "COMPLETED");
    return NextResponse.json({
      demoModeForced: process.env.DEMO_MODE === "true",
      githubTokenConfigured: Boolean(token),
      snapshots: completed.map((j) => ({
        id: j.id,
        repositoryUrl: j.repositoryUrl,
        repositoryName: j.repositoryMeta?.fullName || j.repositoryUrl,
        commitSha: j.repositoryMeta?.commitSha || null,
        completedAt: j.completedAt || j.startedAt,
        fileCount: j.intelligenceSummary?.totalFilesScanned || 0,
      })),
    });
  }

  if (!isValidGitHubUrl(repoUrl)) {
    return NextResponse.json(
      { error: "Invalid GitHub repository URL. Use https://github.com/owner/repo" },
      { status: 400 }
    );
  }

  const parsed = parseGitHubUrl(repoUrl);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid GitHub URL." }, { status: 400 });
  }

  try {
    const commits = await fetchRecentCommits(parsed.owner, parsed.repo, token, 12);
    return NextResponse.json({ repository: `${parsed.owner}/${parsed.repo}`, commits });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch commit history." },
      { status: 502 }
    );
  }
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(`changes:${getClientKey(req.headers)}`, {
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many change-intelligence requests. Please wait." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rate.retryAfterMs / 1000)) } }
    );
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { mode, repositoryUrl, baseRef, headRef, baseJobId, headJobId } = body as {
    mode?: string;
    repositoryUrl?: string;
    baseRef?: string;
    headRef?: string;
    baseJobId?: string;
    headJobId?: string;
  };

  if (mode === "snapshot-diff") {
    if (!baseJobId || !headJobId) {
      return NextResponse.json(
        { error: "Both baseJobId and headJobId are required for snapshot diff." },
        { status: 400 }
      );
    }
    const older = getJob(baseJobId);
    const newer = getJob(headJobId);
    if (!older || !newer || older.status !== "COMPLETED" || newer.status !== "COMPLETED") {
      return NextResponse.json(
        { error: "Select two completed analysis snapshots." },
        { status: 404 }
      );
    }
    return NextResponse.json({ report: compareAnalysisSnapshots(older, newer) });
  }

  if (!repositoryUrl || !isValidGitHubUrl(repositoryUrl)) {
    return NextResponse.json(
      { error: "Invalid GitHub repository URL. Use https://github.com/owner/repo" },
      { status: 400 }
    );
  }
  const parsed = parseGitHubUrl(repositoryUrl);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid GitHub URL." }, { status: 400 });
  }
  if (!baseRef || !headRef) {
    return NextResponse.json(
      { error: "Both baseRef and headRef commit SHAs or branch names are required." },
      { status: 400 }
    );
  }

  try {
    const compare = await compareCommits(
      parsed.owner,
      parsed.repo,
      baseRef,
      headRef,
      process.env.GITHUB_TOKEN || undefined
    );
    return NextResponse.json({
      report: analyzeGitHubCompare(`${parsed.owner}/${parsed.repo}`, compare),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to compare commits." },
      { status: 502 }
    );
  }
}
