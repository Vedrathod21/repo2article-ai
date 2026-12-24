/**
 * GitHub Change Intelligence Engine (Module F)
 * Converts verified commit diffs and multi-run snapshot comparisons into
 * categorized engineering impacts and traceable article opportunities.
 */

import type { AnalysisJob } from "../types";
import type { GitHubCompareFile, GitHubCompareResult } from "./github";

export type ChangeCategory =
  | "API & Routing"
  | "Security & Auth"
  | "Database & Schema"
  | "Core Engine"
  | "UI & Experience"
  | "Tests & QA"
  | "CI/CD & Infra"
  | "Documentation";

export interface CategorizedChange {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  category: ChangeCategory;
  impactScore: number;
}

export interface ChangeOpportunity {
  id: string;
  title: string;
  category: ChangeCategory;
  articleType: string;
  primaryKeyword: string;
  rationale: string;
  evidenceFiles: string[];
  commitRef: string;
  impactScore: number;
  source: "github-compare" | "snapshot-diff";
}

export interface ChangeIntelligenceReport {
  mode: "github-compare" | "snapshot-diff";
  repositoryName: string;
  baseRef: string;
  headRef: string;
  totalCommits: number;
  totalFilesChanged: number;
  totalAdditions: number;
  totalDeletions: number;
  categories: Array<{ category: ChangeCategory; fileCount: number; linesChanged: number }>;
  highImpactFiles: CategorizedChange[];
  opportunities: ChangeOpportunity[];
  commits: Array<{ sha: string; shortSha: string; message: string; author: string; date: string; url: string }>;
}

export function classifyChangedFile(filename: string): { category: ChangeCategory; weight: number } {
  const p = filename.toLowerCase();
  if (/security|auth|crypto|oauth|jwt|rbac|rate.?limit|middleware/.test(p)) {
    return { category: "Security & Auth", weight: 10 };
  }
  if (/prisma|migration|\.sql$|schema|models\//.test(p)) {
    return { category: "Database & Schema", weight: 9 };
  }
  if (/\/api\/|route\.(ts|js)$|routes\/|controller|endpoint|graphql/.test(p)) {
    return { category: "API & Routing", weight: 8 };
  }
  if (/\.github\/|dockerfile|docker-compose|terraform|\.tf$|ci\/|vercel\.json|next\.config/.test(p)) {
    return { category: "CI/CD & Infra", weight: 7 };
  }
  if (/__tests__|\.test\.|\.spec\.|cypress|playwright/.test(p)) {
    return { category: "Tests & QA", weight: 5 };
  }
  if (/\.md$|docs\/|readme|changelog|license/.test(p)) {
    return { category: "Documentation", weight: 3 };
  }
  if (/engine|orchestrat|pipeline|service|worker|queue|cache|lib\//.test(p)) {
    return { category: "Core Engine", weight: 8 };
  }
  return { category: "UI & Experience", weight: 6 };
}

function buildOpportunitiesFromCategories(
  repoName: string,
  baseRef: string,
  headRef: string,
  files: CategorizedChange[],
  source: "github-compare" | "snapshot-diff"
): ChangeOpportunity[] {
  const grouped = new Map<ChangeCategory, CategorizedChange[]>();
  for (const f of files) {
    const arr = grouped.get(f.category) || [];
    arr.push(f);
    grouped.set(f.category, arr);
  }

  const opportunities: ChangeOpportunity[] = [];
  const shortBase = baseRef.slice(0, 7);
  const shortHead = headRef.slice(0, 7);
  const refLabel = `${shortBase}..${shortHead}`;

  const templates: Record<ChangeCategory, { title: (r: string) => string; type: string; kw: (r: string) => string }> = {
    "Security & Auth": {
      title: (r) => `Hardening ${r}: Security & Access Control Changes (${refLabel})`,
      type: "Security Engineering",
      kw: () => "application security hardening walkthrough",
    },
    "Database & Schema": {
      title: (r) => `Evolving Data Models in ${r}: Schema Changes & Migration Notes`,
      type: "Architecture Deep Dive",
      kw: () => "database schema evolution guide",
    },
    "API & Routing": {
      title: (r) => `Inside ${r}'s API Evolution: New & Updated Endpoints`,
      type: "Implementation Guide",
      kw: () => "rest api architecture evolution",
    },
    "Core Engine": {
      title: (r) => `Engineering Deep Dive: Core Logic Changes in ${r} (${refLabel})`,
      type: "Engineering Case Study",
      kw: () => "software architecture refactoring case study",
    },
    "CI/CD & Infra": {
      title: (r) => `Build & Deployment Pipeline Updates in ${r}`,
      type: "Technical Tutorial",
      kw: () => "ci cd pipeline engineering updates",
    },
    "Tests & QA": {
      title: (r) => `Expanding Test Coverage in ${r}: Practical Verification Patterns`,
      type: "Troubleshooting Guide",
      kw: () => "automated testing strategy walkthrough",
    },
    "UI & Experience": {
      title: (r) => `Frontend & UX Improvements Shipped in ${r} (${refLabel})`,
      type: "Implementation Guide",
      kw: () => "frontend architecture ux improvements",
    },
    Documentation: {
      title: (r) => `Documentation & Developer Experience Refinements in ${r}`,
      type: "Developer Experience",
      kw: () => "developer documentation improvements",
    },
  };

  for (const [category, catFiles] of Array.from(grouped.entries())) {
    const sorted = [...catFiles].sort((a, b) => b.impactScore - a.impactScore);
    const totalLines = sorted.reduce((s, f) => s + f.additions + f.deletions, 0);
    // Skip tiny 1-line documentation edits unless it's the only change
    if (category === "Documentation" && totalLines < 10 && grouped.size > 1) continue;

    const avgImpact = Math.round(
      sorted.reduce((s, f) => s + f.impactScore, 0) / Math.max(1, sorted.length)
    );
    const tpl = templates[category];

    opportunities.push({
      id: `chg-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${shortHead}`,
      title: tpl.title(repoName),
      category,
      articleType: tpl.type,
      primaryKeyword: tpl.kw(repoName),
      rationale: `${sorted.length} ${category.toLowerCase()} file${sorted.length === 1 ? "" : "s"} changed (${totalLines} lines touched) between ${shortBase} and ${shortHead}.`,
      evidenceFiles: sorted.slice(0, 5).map((f) => f.filename),
      commitRef: refLabel,
      impactScore: Math.min(100, avgImpact),
      source,
    });
  }

  return opportunities.sort((a, b) => b.impactScore - a.impactScore);
}

export function analyzeGitHubCompare(
  repositoryName: string,
  compare: GitHubCompareResult
): ChangeIntelligenceReport {
  const categorized: CategorizedChange[] = compare.files.map((f: GitHubCompareFile) => {
    const { category, weight } = classifyChangedFile(f.filename);
    const churnBoost = Math.min(25, Math.round(Math.log2((f.additions + f.deletions) + 1) * 3));
    return {
      filename: f.filename,
      status: f.status,
      additions: f.additions,
      deletions: f.deletions,
      category,
      impactScore: Math.min(100, weight * 7 + churnBoost),
    };
  });

  const catTotals = new Map<ChangeCategory, { fileCount: number; linesChanged: number }>();
  for (const c of categorized) {
    const prev = catTotals.get(c.category) || { fileCount: 0, linesChanged: 0 };
    catTotals.set(c.category, {
      fileCount: prev.fileCount + 1,
      linesChanged: prev.linesChanged + c.additions + c.deletions,
    });
  }

  return {
    mode: "github-compare",
    repositoryName,
    baseRef: compare.baseRef,
    headRef: compare.headRef,
    totalCommits: compare.totalCommits,
    totalFilesChanged: categorized.length,
    totalAdditions: categorized.reduce((s, f) => s + f.additions, 0),
    totalDeletions: categorized.reduce((s, f) => s + f.deletions, 0),
    categories: Array.from(catTotals.entries())
      .map(([category, stats]) => ({ category, ...stats }))
      .sort((a, b) => b.linesChanged - a.linesChanged),
    highImpactFiles: [...categorized].sort((a, b) => b.impactScore - a.impactScore).slice(0, 15),
    opportunities: buildOpportunitiesFromCategories(
      repositoryName,
      compare.baseRef,
      compare.headRef,
      categorized,
      "github-compare"
    ),
    commits: compare.commits,
  };
}

function extractSnapshotPaths(job: AnalysisJob): Map<string, string> {
  const paths = new Map<string, string>();
  for (const opp of job.opportunities || []) {
    for (const ev of opp.evidence || []) {
      if (ev.filePath) {
        paths.set(ev.filePath, `${ev.evidenceType}:${ev.symbolName || ""}`);
      }
    }
  }
  for (const ep of job.intelligenceSummary?.endpointsDetected || []) {
    if (ep.filePath) {
      paths.set(ep.filePath, `endpoint:${ep.method} ${ep.path}`);
    }
  }
  for (const sym of job.intelligenceSummary?.symbolsExtracted || []) {
    if (sym.filePath && !paths.has(sym.filePath)) {
      paths.set(sym.filePath, `symbol:${sym.name}`);
    }
  }
  return paths;
}

/**
 * Compares two completed analysis snapshots stored in Repo2Article AI
 * (works offline and in demo mode with zero external API calls).
 */
export function compareAnalysisSnapshots(
  older: AnalysisJob,
  newer: AnalysisJob
): ChangeIntelligenceReport {
  const repoName = newer.repositoryMeta?.fullName || newer.repositoryUrl;
  const oldPaths = extractSnapshotPaths(older);
  const newPaths = extractSnapshotPaths(newer);

  const changed: CategorizedChange[] = [];

  for (const [path, sig] of Array.from(newPaths.entries())) {
    const prev = oldPaths.get(path);
    if (!prev || prev !== sig) {
      const { category, weight } = classifyChangedFile(path);
      changed.push({
        filename: path,
        status: prev ? "modified" : "added",
        additions: prev ? 1 : 10,
        deletions: 0,
        category,
        impactScore: Math.min(100, weight * 8),
      });
    }
  }

  for (const [path] of Array.from(oldPaths.entries())) {
    if (!newPaths.has(path)) {
      const { category, weight } = classifyChangedFile(path);
      changed.push({
        filename: path,
        status: "removed",
        additions: 0,
        deletions: 1,
        category,
        impactScore: Math.min(100, weight * 6),
      });
    }
  }

  const baseRef = older.repositoryMeta?.commitSha || older.commitSha || older.id.slice(0, 7);
  const headRef = newer.repositoryMeta?.commitSha || newer.commitSha || newer.id.slice(0, 7);

  const catTotals = new Map<ChangeCategory, { fileCount: number; linesChanged: number }>();
  for (const c of changed) {
    const prev = catTotals.get(c.category) || { fileCount: 0, linesChanged: 0 };
    catTotals.set(c.category, {
      fileCount: prev.fileCount + 1,
      linesChanged: prev.linesChanged + c.additions + c.deletions,
    });
  }

  return {
    mode: "snapshot-diff",
    repositoryName: repoName,
    baseRef,
    headRef,
    totalCommits: 0,
    totalFilesChanged: changed.length,
    totalAdditions: changed.reduce((s, f) => s + f.additions, 0),
    totalDeletions: changed.reduce((s, f) => s + f.deletions, 0),
    categories: Array.from(catTotals.entries())
      .map(([category, stats]) => ({ category, ...stats }))
      .sort((a, b) => b.fileCount - a.fileCount),
    highImpactFiles: [...changed].sort((a, b) => b.impactScore - a.impactScore).slice(0, 15),
    opportunities: buildOpportunitiesFromCategories(
      repoName,
      baseRef,
      headRef,
      changed,
      "snapshot-diff"
    ),
    commits: [],
  };
}
