/**
 * Tests for Article Studio generator, Quality Auditor, HTML escaping,
 * Content Gap Analyzer, Strategy store, and Workspace Preferences.
 */

import {
  createSlug,
  exportDraftAsHtml,
  exportDraftAsMarkdown,
  generateArticleDraft,
  regenerateSingleSection,
} from "../src/lib/articles/generator";
import { auditArticleDraft } from "../src/lib/articles/auditor";
import {
  deleteDraft,
  duplicateDraft,
  listDrafts,
  saveDraft,
  updateDraft,
} from "../src/lib/articles/store";
import { analyzeContentGaps } from "../src/lib/analysis/content-gaps";
import { discoverOpportunitiesWithIntelligence } from "../src/lib/analysis/opportunity-engine";
import {
  createStrategyItem,
  deleteStrategyItem,
  getStrategySummary,
  listStrategyItems,
  updateStrategyItem,
} from "../src/lib/strategy/store";
import { getPreferences, updatePreferences } from "../src/lib/config/preferences";
import type { AnalysisJob, RepositoryMeta } from "../src/lib/types";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

const meta: RepositoryMeta = {
  id: "repo-1",
  name: "atlas-api",
  fullName: "org/atlas-api",
  url: "https://github.com/org/atlas-api",
  description: "High-reliability TypeScript REST API service with Prisma and security hardening",
  defaultBranch: "main",
  language: "TypeScript",
  languages: { TypeScript: 20000 },
  stars: 20,
  forks: 3,
  topics: ["typescript", "api"],
  license: "MIT",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  commitSha: "deadbeef1234",
  isPrivate: false,
};

const { opportunities, intelligenceSummary } = discoverOpportunitiesWithIntelligence({
  meta,
  files: [
    { path: "package.json", language: "JSON", size: 400 },
    { path: "src/app/api/orders/route.ts", language: "TypeScript", size: 900 },
    { path: "src/lib/security.ts", language: "TypeScript", size: 800 },
    { path: "prisma/schema.prisma", language: "Prisma", size: 600 },
  ],
  readme: "# Atlas API\nTypeScript REST API with GraphQL API evaluation.",
  keyContents: {
    "package.json": JSON.stringify({
      dependencies: { next: "14.2.5", "@prisma/client": "5", zod: "3", "bullmq": "5" },
    }),
    "src/app/api/orders/route.ts": "export async function POST() { return new Response('ok'); }",
    "src/lib/security.ts": "export function redactSecrets(x: string) { return x; }",
    "prisma/schema.prisma": "model Order {\n  id String @id\n}",
  },
});

const job: AnalysisJob = {
  id: "job-studio-1",
  repositoryUrl: meta.url,
  repositoryMeta: meta,
  status: "COMPLETED",
  progressStage: "Analysis complete",
  progressPercent: 100,
  opportunities,
  intelligenceSummary,
  startedAt: new Date().toISOString(),
  commitSha: meta.commitSha,
};

// 1. Slug generation
assert(createSlug("Next.js & TypeScript Architecture!") === "nextjs-typescript-architecture", "slug normalized");

// 2. Article draft generation & auditing
const opp = opportunities[0];
const draft = generateArticleDraft(job, opp, { length: "deep-dive", seoLevel: "high", tone: "tutorial" });
assert(draft.sections.length >= 6, `expected >= 6 sections in deep-dive, got ${draft.sections.length}`);
assert(draft.sections.some((s) => s.kind === "faq"), "FAQ section generated for high SEO / deep-dive");
assert(draft.audit.overallScore >= 40 && draft.audit.overallScore <= 100, "valid audit score");
assert(draft.generationSource === "deterministic-evidence", "honest generation source label");

// 3. Export security (HTML escaping blocks XSS injection)
const xssDraft = {
  ...draft,
  title: '<script>alert("xss")</script> Safe Title',
};
const html = exportDraftAsHtml(xssDraft);
assert(!html.includes("<script>alert"), "raw script tag escaped in HTML export");
assert(html.includes("&lt;script&gt;"), "HTML entities properly emitted");

const md = exportDraftAsMarkdown(draft);
assert(md.includes("---") && md.includes(`primary_keyword: "${draft.seoMeta.primaryKeyword}"`), "markdown frontmatter present");

// 4. Draft store CRUD + section regeneration + duplicate
const saved = saveDraft(draft);
assert(listDrafts().some((d) => d.id === saved.id), "draft saved");
const regenSections = regenerateSingleSection(saved, saved.sections[0].id, job, opp);
const updated = updateDraft(saved.id, { sections: regenSections, status: "review" });
assert(updated?.revision === 2 && updated.status === "review", "revision bumped & status updated");
const copy = duplicateDraft(saved.id);
assert(copy !== null && copy.id !== saved.id && copy.status === "draft", "draft duplicated cleanly");
assert(deleteDraft(saved.id) && (copy ? deleteDraft(copy.id) : true), "drafts deleted");

// 5. Direct Quality Auditor verification
const lowAudit = auditArticleDraft({
  title: "Short",
  sections: [{ id: "s1", kind: "intro", heading: "Intro", content: "Tiny text." }],
  seoMeta: {
    seoTitle: "Unrelated",
    metaDescription: "Too short",
    slug: "short",
    primaryKeyword: "distributed consensus",
    secondaryKeywords: [],
    internalLinks: [],
    externalReferences: [],
  },
  controls: { length: "deep-dive", depth: "ADVANCED", audience: "engineers", tone: "pragmatic", format: "deep-dive", language: "English", seoLevel: "balanced" },
  evidencePaths: ["src/consensus.ts"],
  evidenceSymbols: ["electLeader"],
});
assert(lowAudit.overallScore < draft.audit.overallScore, "weak draft scores lower than evidence-grounded draft");
assert(lowAudit.recommendations.length >= 3, "auditor emits actionable recommendations");

// 6. Content Gap Analyzer
const gaps = analyzeContentGaps(job, []);
assert(gaps.some((g) => g.category === "docs_only"), "content gap analyzer flags README-only claims");

// 7. Strategy store CRUD
const sItem = createStrategyItem({
  title: opp.title,
  primaryKeyword: opp.primaryKeyword,
  articleType: opp.articleType,
  difficulty: opp.difficulty,
  repositoryName: meta.fullName,
  jobId: job.id,
  opportunityId: opp.id,
  stage: "planned",
  priority: "high",
  notes: "Initial test item",
});
assert(listStrategyItems().some((i) => i.id === sItem.id), "strategy item created");
const sDup = createStrategyItem({ ...sItem });
assert(sDup.id === sItem.id, "duplicate opportunity prevented in strategy store");
const sUpd = updateStrategyItem(sItem.id, { stage: "drafting" });
assert(sUpd?.stage === "drafting", "strategy stage updated");
assert(getStrategySummary().drafting >= 1, "strategy summary counts drafting");
assert(deleteStrategyItem(sItem.id), "strategy item deleted");

// 8. Preferences validation
const prefs = updatePreferences({ defaultLength: "deep-dive", defaultTone: "pragmatic", useCommitCache: false });
assert(prefs.defaultLength === "deep-dive" && prefs.useCommitCache === false, "preferences updated");
assert(getPreferences().defaultTone === "pragmatic", "preferences persisted");

console.log(`✓ studio, auditor, gap-analyzer & strategy tests passed (audit ${draft.audit.overallScore}/100, ${gaps.length} gaps)`);
