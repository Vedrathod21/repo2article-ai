import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/analysis/orchestrator";
import { generateArticleDraft } from "@/lib/articles/generator";
import { enrichArticleSectionsWithAI } from "@/lib/ai/provider";
import { listDrafts, saveDraft } from "@/lib/articles/store";
import { getPreferences } from "@/lib/config/preferences";
import type { ArticleWritingControls } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const drafts = listDrafts();
  return NextResponse.json({ drafts });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { jobId, opportunityId, controls, useAI } = body as {
    jobId?: unknown;
    opportunityId?: unknown;
    controls?: Partial<ArticleWritingControls>;
    useAI?: unknown;
  };

  if (typeof jobId !== "string" || typeof opportunityId !== "string") {
    return NextResponse.json(
      { error: "jobId and opportunityId are required" },
      { status: 400 }
    );
  }

  const job = getJob(jobId);
  if (!job || job.status !== "COMPLETED") {
    return NextResponse.json(
      { error: "Completed analysis job not found" },
      { status: 404 }
    );
  }

  const opp = job.opportunities.find((o) => o.id === opportunityId);
  if (!opp) {
    return NextResponse.json(
      { error: "Article opportunity not found on this job" },
      { status: 404 }
    );
  }

  const prefs = getPreferences();
  const mergedControls: Partial<ArticleWritingControls> = {
    length: prefs.defaultLength,
    tone: prefs.defaultTone,
    depth: opp.difficulty,
    audience: prefs.defaultAudience,
    seoLevel: prefs.defaultSeoLevel,
    ...(controls || {}),
  };

  let draft = generateArticleDraft(job, opp, mergedControls);
  let enrichmentNote: string | undefined;

  if (useAI) {
    const enrichment = await enrichArticleSectionsWithAI({
      job,
      opp,
      baseSections: draft.sections,
      controls: draft.controls,
    });
    if (enrichment.enriched && enrichment.sections) {
      draft = {
        ...draft,
        sections: enrichment.sections,
        generationSource: "llm-hybrid",
      };
    } else {
      enrichmentNote = enrichment.reason;
    }
  }

  const saved = saveDraft(draft);
  return NextResponse.json({ draft: saved, enrichmentNote }, { status: 201 });
}
