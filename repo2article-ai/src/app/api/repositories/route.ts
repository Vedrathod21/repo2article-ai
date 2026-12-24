import { NextResponse } from "next/server";
import { listJobs } from "@/lib/analysis/orchestrator";
import { analyzeContentGaps } from "@/lib/analysis/content-gaps";
import { listDrafts } from "@/lib/articles/store";
import type { AnalysisJob } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const completed = listJobs().filter((j) => j.status === "COMPLETED");
  const drafts = listDrafts();

  // Group latest completed analysis per unique repository
  const latestMap = new Map<string, AnalysisJob>();
  for (const job of completed) {
    const key = (job.repositoryMeta?.fullName || job.repositoryUrl).toLowerCase();
    if (!latestMap.has(key)) latestMap.set(key, job);
  }

  const repositories = Array.from(latestMap.values()).map((job) => {
    const repoDrafts = drafts.filter(
      (d) => d.jobId === job.id || d.repositoryUrl === job.repositoryUrl
    );
    const gaps = analyzeContentGaps(job, drafts);
    const verifiedCount = job.opportunities.filter(
      (o) =>
        o.evidenceStatus === "IMPLEMENTED" ||
        o.evidenceStatus === "PARTIALLY_IMPLEMENTED"
    ).length;

    return {
      jobId: job.id,
      fullName: job.repositoryMeta?.fullName || job.repositoryUrl,
      name: job.repositoryMeta?.name || job.repositoryUrl,
      url: job.repositoryUrl,
      description: job.repositoryMeta?.description || null,
      language: job.repositoryMeta?.language || null,
      stars: job.repositoryMeta?.stars || 0,
      forks: job.repositoryMeta?.forks || 0,
      commitSha: job.commitSha || null,
      analyzedAt: job.completedAt || job.startedAt,
      mode: job.mode || "live",
      isCached: Boolean(job.isCached),
      totalOpportunities: job.opportunities.length,
      verifiedOpportunities: verifiedCount,
      draftCount: repoDrafts.length,
      intelligenceSummary: job.intelligenceSummary || null,
      gaps,
    };
  });

  return NextResponse.json({ repositories });
}
