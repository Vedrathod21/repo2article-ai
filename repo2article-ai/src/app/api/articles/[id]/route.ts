import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/analysis/orchestrator";
import {
  exportDraftAsHtml,
  exportDraftAsMarkdown,
  regenerateSingleSection,
} from "@/lib/articles/generator";
import {
  deleteDraft,
  duplicateDraft,
  getDraft,
  updateDraft,
} from "@/lib/articles/store";
import { exportDraftAsDocx } from "@/lib/reports/exporter";
import {
  toMediumPayload,
  toNotionBlocksPayload,
  toWordPressPayload,
} from "@/lib/publishing/adapters";
import type { ArticleDraftStatus, ArticleSection, ArticleSeoMeta, ArticleWritingControls } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const draft = getDraft(context.params.id);
  if (!draft) {
    return NextResponse.json({ error: "Draft not found" }, { status: 404 });
  }

  const format = req.nextUrl.searchParams.get("format");
  const slug = draft.seoMeta.slug || "article";

  if (format === "markdown") {
    return new NextResponse(exportDraftAsMarkdown(draft), {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}.md"`,
      },
    });
  }
  if (format === "html") {
    return new NextResponse(exportDraftAsHtml(draft), {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}.html"`,
      },
    });
  }
  if (format === "docx") {
    const buffer = await exportDraftAsDocx(draft);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${slug}.docx"`,
      },
    });
  }
  if (format === "wordpress") {
    return new NextResponse(JSON.stringify(toWordPressPayload(draft), null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}-wordpress.json"`,
      },
    });
  }
  if (format === "medium") {
    return new NextResponse(JSON.stringify(toMediumPayload(draft), null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}-medium.json"`,
      },
    });
  }
  if (format === "notion") {
    return new NextResponse(JSON.stringify(toNotionBlocksPayload(draft), null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}-notion.json"`,
      },
    });
  }

  return NextResponse.json({ draft });
}

export async function PATCH(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const existing = getDraft(context.params.id);
  if (!existing) {
    return NextResponse.json({ error: "Draft not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { action, sectionId, title, status, sections, seoMeta, controls } = body as {
    action?: string;
    sectionId?: string;
    title?: string;
    status?: ArticleDraftStatus;
    sections?: ArticleSection[];
    seoMeta?: ArticleSeoMeta;
    controls?: ArticleWritingControls;
  };

  if (action === "duplicate") {
    const copy = duplicateDraft(context.params.id);
    return NextResponse.json({ draft: copy }, { status: 201 });
  }

  if (action === "regenerate_section" && typeof sectionId === "string") {
    const job = getJob(existing.jobId);
    const opp = job?.opportunities.find((o) => o.id === existing.opportunityId);
    const nextSections = regenerateSingleSection(existing, sectionId, job, opp);
    const updated = updateDraft(existing.id, { sections: nextSections });
    return NextResponse.json({ draft: updated });
  }

  const patch: Partial<Pick<typeof existing, "title" | "status" | "sections" | "seoMeta" | "controls">> = {};
  if (typeof title === "string" && title.trim()) patch.title = title.trim().slice(0, 200);
  if (status && ["draft", "review", "ready", "published"].includes(status)) patch.status = status;
  if (Array.isArray(sections)) patch.sections = sections;
  if (seoMeta && typeof seoMeta === "object") patch.seoMeta = seoMeta;
  if (controls && typeof controls === "object") patch.controls = controls;

  const updated = updateDraft(context.params.id, patch);
  return NextResponse.json({ draft: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  const deleted = deleteDraft(context.params.id);
  if (!deleted) {
    return NextResponse.json({ error: "Draft not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
