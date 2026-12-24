import { NextRequest, NextResponse } from "next/server";
import {
  createStrategyItem,
  deleteStrategyItem,
  getStrategySummary,
  listStrategyItems,
  updateStrategyItem,
} from "@/lib/strategy/store";
import type { ArticleType, Difficulty, StrategyPriority, StrategyStage } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    items: listStrategyItems(),
    summary: getStrategySummary(),
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const {
    title,
    primaryKeyword,
    articleType,
    difficulty,
    repositoryName,
    jobId,
    opportunityId,
    draftId,
    stage,
    priority,
    targetDate,
    notes,
  } = body as {
    title?: unknown;
    primaryKeyword?: unknown;
    articleType?: ArticleType;
    difficulty?: Difficulty;
    repositoryName?: unknown;
    jobId?: string;
    opportunityId?: string;
    draftId?: string;
    stage?: StrategyStage;
    priority?: StrategyPriority;
    targetDate?: string;
    notes?: string;
  };

  if (typeof title !== "string" || !title.trim() || typeof primaryKeyword !== "string") {
    return NextResponse.json(
      { error: "title and primaryKeyword are required" },
      { status: 400 }
    );
  }

  const safeStage: StrategyStage =
    stage && ["backlog", "planned", "drafting", "review", "published"].includes(stage)
      ? stage
      : "planned";
  const safePriority: StrategyPriority =
    priority && ["high", "medium", "low"].includes(priority) ? priority : "medium";
  const safeDiff: Difficulty =
    difficulty && ["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXPERT"].includes(difficulty)
      ? difficulty
      : "INTERMEDIATE";

  const item = createStrategyItem({
    title: title.trim().slice(0, 180),
    primaryKeyword: primaryKeyword.trim().slice(0, 120),
    articleType: articleType || "Technical Tutorial",
    difficulty: safeDiff,
    repositoryName:
      typeof repositoryName === "string" ? repositoryName.trim().slice(0, 120) : "General",
    jobId,
    opportunityId,
    draftId,
    stage: safeStage,
    priority: safePriority,
    targetDate: typeof targetDate === "string" ? targetDate.slice(0, 20) : undefined,
    notes: typeof notes === "string" ? notes.slice(0, 500) : "",
  });

  return NextResponse.json({ item, summary: getStrategySummary() }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { id, stage, priority, targetDate, notes, draftId, title } = body as {
    id?: unknown;
    stage?: StrategyStage;
    priority?: StrategyPriority;
    targetDate?: string;
    notes?: string;
    draftId?: string;
    title?: string;
  };

  if (typeof id !== "string" || !id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const patch: Parameters<typeof updateStrategyItem>[1] = {};
  if (stage && ["backlog", "planned", "drafting", "review", "published"].includes(stage)) {
    patch.stage = stage;
  }
  if (priority && ["high", "medium", "low"].includes(priority)) {
    patch.priority = priority;
  }
  if (typeof targetDate === "string") patch.targetDate = targetDate.slice(0, 20);
  if (typeof notes === "string") patch.notes = notes.slice(0, 500);
  if (typeof draftId === "string") patch.draftId = draftId;
  if (typeof title === "string" && title.trim()) patch.title = title.trim().slice(0, 180);

  const updated = updateStrategyItem(id, patch);
  if (!updated) {
    return NextResponse.json({ error: "Strategy item not found" }, { status: 404 });
  }

  return NextResponse.json({ item: updated, summary: getStrategySummary() });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }
  if (!deleteStrategyItem(id)) {
    return NextResponse.json({ error: "Strategy item not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, summary: getStrategySummary() });
}
