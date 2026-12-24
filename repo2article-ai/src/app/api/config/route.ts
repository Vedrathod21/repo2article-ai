import { NextRequest, NextResponse } from "next/server";
import { getPreferences, updatePreferences } from "@/lib/config/preferences";
import type { WorkspacePreferences } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Returns non-sensitive boolean integration flags and workspace preferences.
 * Never exposes secret values to the client.
 */
export async function GET() {
  return NextResponse.json({
    githubTokenConfigured: Boolean(process.env.GITHUB_TOKEN),
    aiProviderConfigured: Boolean(process.env.OPENAI_API_KEY),
    seoProviderConfigured: Boolean(process.env.SEO_API_KEY),
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    demoModeForced: process.env.DEMO_MODE === "true",
    storageMode: process.env.DATABASE_URL ? "postgresql-ready" : "in-memory-mvp",
    preferences: getPreferences(),
  });
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const updated = updatePreferences(body as Partial<WorkspacePreferences>);
  return NextResponse.json({ preferences: updated });
}
