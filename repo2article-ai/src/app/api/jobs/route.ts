import { NextRequest, NextResponse } from "next/server";
import { getJob, listJobs, getDashboardStats } from "@/lib/analysis/orchestrator";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");

  if (id) {
    const job = getJob(id);
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    return NextResponse.json({ job });
  }

  const jobs = listJobs();
  const stats = getDashboardStats();
  return NextResponse.json({ jobs, stats });
}
