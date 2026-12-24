import { NextRequest, NextResponse } from "next/server";
import {
  cancelJob,
  deleteJob,
  getCrossRepoInsights,
  getDashboardStats,
  getJob,
  listJobs,
} from "@/lib/analysis/orchestrator";
import { compareAnalysisJobs } from "@/lib/analysis/cross-repo";
import { listDrafts } from "@/lib/articles/store";
import { getStrategySummary } from "@/lib/strategy/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const id = params.get("id");
  const compareBase = params.get("compareBase");
  const compareTarget = params.get("compareTarget");

  if (compareBase && compareTarget) {
    const baseJob = getJob(compareBase);
    const targetJob = getJob(compareTarget);
    if (!baseJob || !targetJob) {
      return NextResponse.json(
        { error: "One or both analysis jobs were not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ diff: compareAnalysisJobs(baseJob, targetJob) });
  }

  if (id) {
    const job = getJob(id);
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    return NextResponse.json({ job });
  }

  const jobs = listJobs();
  const baseStats = getDashboardStats();
  const drafts = listDrafts();
  const strategySummary = getStrategySummary();

  // Compute aggregate repository intelligence metrics across latest snapshot per unique repo
  const completed = jobs.filter((j) => j.status === "COMPLETED");
  const latestMap = new Map<string, (typeof completed)[number]>();
  for (const j of completed) {
    const k = (j.repositoryMeta?.fullName || j.repositoryUrl).toLowerCase();
    if (!latestMap.has(k)) latestMap.set(k, j);
  }
  const uniqueJobs = Array.from(latestMap.values());
  const totalFilesAnalyzed = uniqueJobs.reduce(
    (sum, j) => sum + (j.intelligenceSummary?.totalFilesScanned || 0),
    0
  );
  const techSet = new Set<string>();
  for (const j of uniqueJobs) {
    for (const fw of j.intelligenceSummary?.frameworks || []) techSet.add(fw);
    if (j.repositoryMeta?.language) techSet.add(j.repositoryMeta.language);
  }

  return NextResponse.json({
    jobs,
    stats: {
      ...baseStats,
      totalFilesAnalyzed,
      technologiesDetected: techSet.size,
      generatedArticles: drafts.length,
      strategyPipeline: strategySummary,
    },
    crossRepoInsights: getCrossRepoInsights(),
  });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const { id, action } = body as { id?: unknown; action?: unknown };
  if (typeof id !== "string" || action !== "cancel") {
    return NextResponse.json({ error: "id and action='cancel' are required" }, { status: 400 });
  }
  const job = cancelJob(id);
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }
  return NextResponse.json({ job });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Job id is required" }, { status: 400 });
  }
  const removed = deleteJob(id);
  if (!removed) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, id });
}
