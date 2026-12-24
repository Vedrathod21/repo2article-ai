/**
 * Article Drafts Store (globalThis-backed for Next.js API route sharing).
 * Designed to swap cleanly onto Prisma/PostgreSQL when DATABASE_URL is configured.
 */

import type { ArticleDraft } from "../types";
import { generateId } from "../utils";
import { refreshDraftAudit } from "./auditor";

const globalForDrafts = globalThis as typeof globalThis & {
  __repo2articleDrafts?: Map<string, ArticleDraft>;
};
const drafts = globalForDrafts.__repo2articleDrafts ?? new Map<string, ArticleDraft>();
globalForDrafts.__repo2articleDrafts = drafts;

export function listDrafts(): ArticleDraft[] {
  return Array.from(drafts.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function getDraft(id: string): ArticleDraft | undefined {
  return drafts.get(id);
}

export function saveDraft(draft: ArticleDraft): ArticleDraft {
  const audited = refreshDraftAudit(draft);
  drafts.set(audited.id, audited);
  return audited;
}

export function updateDraft(
  id: string,
  patch: Partial<Pick<ArticleDraft, "title" | "status" | "sections" | "seoMeta" | "controls">>
): ArticleDraft | null {
  const existing = drafts.get(id);
  if (!existing) return null;

  const updated: ArticleDraft = refreshDraftAudit({
    ...existing,
    ...patch,
    revision: existing.revision + 1,
    updatedAt: new Date().toISOString(),
  });
  drafts.set(id, updated);
  return updated;
}

export function duplicateDraft(id: string): ArticleDraft | null {
  const existing = drafts.get(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  const copy: ArticleDraft = refreshDraftAudit({
    ...existing,
    id: generateId(),
    title: `${existing.title} (Copy)`,
    status: "draft",
    revision: 1,
    createdAt: now,
    updatedAt: now,
    sections: existing.sections.map((s) => ({ ...s, id: generateId() })),
    seoMeta: {
      ...existing.seoMeta,
      slug: `${existing.seoMeta.slug}-copy`,
    },
  });
  drafts.set(copy.id, copy);
  return copy;
}

export function deleteDraft(id: string): boolean {
  return drafts.delete(id);
}
