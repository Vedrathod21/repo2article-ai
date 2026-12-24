/**
 * Content Gap Analyzer
 * Compares verified repository signals (endpoints, architecture patterns,
 * extracted symbols, frameworks, and README-only claims) against existing
 * article opportunities and generated drafts to surface uncovered topics.
 */

import type {
  AnalysisJob,
  ArticleDraft,
  ContentGapItem,
} from "../types";
import { generateId } from "../utils";

export function analyzeContentGaps(
  job: AnalysisJob,
  drafts: ArticleDraft[] = []
): ContentGapItem[] {
  const intel = job.intelligenceSummary;
  if (!intel) return [];

  const coveredCorpus = [
    ...job.opportunities.map(
      (o) => `${o.title} ${o.primaryKeyword} ${o.technicalSummary} ${o.evidence.map((e) => `${e.filePath} ${e.symbolName || ""}`).join(" ")}`
    ),
    ...drafts
      .filter((d) => d.jobId === job.id || d.repositoryUrl === job.repositoryUrl)
      .map((d) => `${d.title} ${d.seoMeta.primaryKeyword}`),
  ]
    .join(" \n ")
    .toLowerCase();

  const gaps: ContentGapItem[] = [];

  // 1. Uncovered architectural patterns
  for (const pattern of intel.architecturePatterns) {
    const keyToken = pattern.toLowerCase().split(" ")[0];
    if (keyToken.length >= 4 && !coveredCorpus.includes(keyToken)) {
      gaps.push({
        id: generateId(),
        category: "pattern",
        label: pattern,
        reason: `Verified architectural pattern "${pattern}" has no dedicated article opportunity yet.`,
        suggestedAngle: `Architecture Deep Dive: Applying ${pattern} in ${job.repositoryMeta?.name || "this project"}`,
        evidence: `Detected in repository structure/source analysis`,
      });
    }
  }

  // 2. Uncovered frameworks
  for (const fw of intel.frameworks.slice(0, 12)) {
    const norm = fw.toLowerCase();
    if (!coveredCorpus.includes(norm) && !["react"].includes(norm)) {
      gaps.push({
        id: generateId(),
        category: "dependency",
        label: fw,
        reason: `"${fw}" is declared in repository dependencies but not highlighted in any opportunity.`,
        suggestedAngle: `Implementation Guide: Practical ${fw} patterns used in ${job.repositoryMeta?.name || "production"}`,
        evidence: `Declared in repository dependency manifest`,
      });
    }
  }

  // 3. Uncovered API endpoints
  for (const ep of intel.endpointsDetected.slice(0, 10)) {
    const slugToken = ep.path.split("/").filter(Boolean).pop() || ep.path;
    if (slugToken.length >= 3 && !coveredCorpus.includes(slugToken.toLowerCase())) {
      gaps.push({
        id: generateId(),
        category: "endpoint",
        label: `${ep.method} ${ep.path}`,
        reason: `Detected API route handler is not explicitly documented in current content topics.`,
        suggestedAngle: `Technical Tutorial: Designing the ${ep.method} ${ep.path} endpoint with validation`,
        evidence: `${ep.filePath}${ep.line ? `:${ep.line}` : ""}`,
      });
    }
  }

  // 4. Uncovered exported symbols (functions/classes)
  for (const sym of intel.symbolsExtracted.slice(0, 20)) {
    if (sym.kind !== "function" && sym.kind !== "class") continue;
    if (sym.name.length < 5) continue;
    if (!coveredCorpus.includes(sym.name.toLowerCase())) {
      gaps.push({
        id: generateId(),
        category: "symbol",
        label: `${sym.name} (${sym.kind})`,
        reason: `Core exported ${sym.kind} has no direct coverage in existing article outlines.`,
        suggestedAngle: `Code Walkthrough: How ${sym.name} powers core repository behavior`,
        evidence: `${sym.filePath}${sym.line ? `:${sym.line}` : ""}`,
      });
      if (gaps.filter((g) => g.category === "symbol").length >= 4) break;
    }
  }

  // 5. README-only mentions needing implementation verification before writing
  for (const mention of intel.documentedOnlyMentions) {
    gaps.push({
      id: generateId(),
      category: "docs_only",
      label: mention,
      reason: `Referenced in README.md without verified source code — complete or verify before publishing a tutorial.`,
      suggestedAngle: `Design Comparison: Evaluating approaches for ${mention}`,
      evidence: `README.md only (unverified in source)`,
    });
  }

  return gaps.slice(0, 12);
}
