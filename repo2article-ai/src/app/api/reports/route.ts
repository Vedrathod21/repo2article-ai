import { NextRequest, NextResponse } from "next/server";
import { getCrossRepoInsights, listJobs } from "@/lib/analysis/orchestrator";
import { listDrafts } from "@/lib/articles/store";
import { listStrategyItems } from "@/lib/strategy/store";
import {
  buildKnowledgeGraph,
  buildKnowledgeGraphMermaid,
} from "@/lib/intelligence/knowledge-graph";
import { buildOperationalScenarios } from "@/lib/intelligence/scenarios";
import { getSeoProviderStatus } from "@/lib/seo/provider";
import {
  exportMasterReportAsDocx,
  exportMasterReportAsHtml,
  exportMasterReportAsMarkdown,
} from "@/lib/reports/exporter";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const jobs = listJobs();
  const drafts = listDrafts();
  const strategy = listStrategyItems();
  const crossRepoInsights = getCrossRepoInsights();
  const seoStatus = getSeoProviderStatus();
  const scenarios = buildOperationalScenarios({
    jobs,
    githubTokenConfigured: Boolean(process.env.GITHUB_TOKEN),
    aiProviderConfigured: Boolean(process.env.OPENAI_API_KEY),
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    demoModeForced: process.env.DEMO_MODE === "true",
  });
  const knowledgeGraph = buildKnowledgeGraph(jobs, drafts);
  const generatedAt = new Date().toISOString();

  const reportData = {
    generatedAt,
    jobs,
    drafts,
    strategy,
    crossRepoInsights,
    scenarios,
  };

  const format = req.nextUrl.searchParams.get("format");

  if (format === "mermaid") {
    return new NextResponse(buildKnowledgeGraphMermaid(knowledgeGraph), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": 'attachment; filename="repo2article-knowledge-graph.mmd"',
      },
    });
  }
  if (format === "docx") {
    const buffer = await exportMasterReportAsDocx(reportData);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": 'attachment; filename="repo2article-master-report.docx"',
      },
    });
  }
  if (format === "markdown") {
    return new NextResponse(exportMasterReportAsMarkdown(reportData), {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": 'attachment; filename="repo2article-master-report.md"',
      },
    });
  }
  if (format === "html") {
    return new NextResponse(exportMasterReportAsHtml(reportData), {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": 'inline; filename="repo2article-master-report.html"',
      },
    });
  }

  return NextResponse.json({
    generatedAt,
    summary: {
      completedAnalyses: jobs.filter((j) => j.status === "COMPLETED").length,
      totalOpportunities: jobs
        .filter((j) => j.status === "COMPLETED")
        .reduce((s, j) => s + j.opportunities.length, 0),
      totalDrafts: drafts.length,
      totalStrategyItems: strategy.length,
    },
    systemAudit: {
      githubTokenConfigured: Boolean(process.env.GITHUB_TOKEN),
      aiProviderConfigured: Boolean(process.env.OPENAI_API_KEY),
      seoProviderConfigured: seoStatus.configured,
      databaseConfigured: Boolean(process.env.DATABASE_URL),
      demoModeForced: process.env.DEMO_MODE === "true",
      storageMode: process.env.DATABASE_URL ? "postgresql-ready" : "in-memory-mvp",
      modulesOnline: 11,
      exportFormats: ["DOCX", "Markdown", "HTML/Print-PDF", "Mermaid", "CSV", "WordPress JSON", "Medium JSON", "Notion JSON"],
    },
    knowledgeGraph,
    mermaid: buildKnowledgeGraphMermaid(knowledgeGraph),
    scenarios,
    crossRepoInsights,
  });
}
