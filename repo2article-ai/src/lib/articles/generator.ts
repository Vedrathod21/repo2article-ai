/**
 * Evidence-Grounded Article Generator & Exporter
 * Generates structured, editable technical article drafts grounded strictly in
 * verified repository metadata, file paths, symbols, endpoints, and limitations.
 *
 * Guarantees:
 * - Never fabricates repository-specific source code lines
 * - Inserts clear placeholder markers where raw source excerpts should be pasted
 * - Safely escapes untrusted text when exporting standalone HTML
 */

import type {
  AnalysisJob,
  ArticleDraft,
  ArticleOpportunity,
  ArticleSection,
  ArticleSeoMeta,
  ArticleWritingControls,
} from "../types";
import { generateId } from "../utils";
import { sanitizeUntrustedText } from "../security";
import { auditArticleDraft } from "./auditor";

export const DEFAULT_CONTROLS: ArticleWritingControls = {
  length: "standard",
  depth: "INTERMEDIATE",
  audience: "Full-stack & backend software engineers",
  tone: "architectural",
  format: "deep-dive",
  language: "English",
  seoLevel: "balanced",
};

export function createSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 72) || "technical-article";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildMetaDescription(opp: ArticleOpportunity, repoName: string): string {
  const base = `${opp.primaryKeyword}: ${opp.technicalSummary} Learn real architecture decisions and trade-offs from ${repoName}.`;
  const clean = sanitizeUntrustedText(base, 160);
  if (clean.length >= 110) return clean;
  return sanitizeUntrustedText(
    `${clean} Includes verified file references, implementation steps, and engineering limitations.`,
    160
  );
}

function buildSections(
  job: AnalysisJob,
  opp: ArticleOpportunity,
  controls: ArticleWritingControls
): ArticleSection[] {
  const repoName = job.repositoryMeta?.fullName || job.repositoryUrl;
  const commitShort = job.commitSha ? job.commitSha.slice(0, 7) : "latest";
  const intel = job.intelligenceSummary;
  const primaryEvidence = opp.evidence.filter((e) => e.evidenceType !== "docs");
  const evidenceList = primaryEvidence.length > 0 ? primaryEvidence : opp.evidence;

  const symbols = evidenceList
    .map((e) => e.symbolName)
    .filter((s): s is string => Boolean(s));
  const files = evidenceList.map((e) => e.filePath);
  const endpoints = (intel?.endpointsDetected || []).slice(0, 5);
  const frameworks = (intel?.frameworks || []).slice(0, 6);

  const toneLead =
    controls.tone === "tutorial"
      ? `In this step-by-step guide for ${controls.audience}, we walk through`
      : controls.tone === "pragmatic"
      ? `Shipping reliable engineering means focusing on real code rather than idealized diagrams. Here is how`
      : controls.tone === "editorial"
      ? `Software architecture reveals its real character under practical constraints. Looking closely at`
      : `Understanding **${opp.primaryKeyword}** starts with examining concrete implementation boundaries.`;

  const introSection: ArticleSection = {
    id: generateId(),
    kind: "intro",
    heading: "Introduction & Problem Context",
    content: [
      `${toneLead} **${repoName}** (snapshot \`${commitShort}\`) tackles this problem with verifiable implementation evidence.`,
      ``,
      `Rather than repeating generic theory, this article grounds every architectural takeaway in the repository's actual structure${frameworks.length ? ` (${frameworks.join(", ")})` : ""}. Target reader: **${controls.audience}** at a **${controls.depth.toLowerCase()}** level.`,
      ``,
      `**What you will learn:**`,
      `- How the repository organizes responsibilities for ${opp.primaryKeyword}.`,
      `- Which modules, symbols, and configuration files carry the core logic.`,
      `- Honest trade-offs, limitations, and next steps to consider in production.`,
    ].join("\n"),
  };

  const archLines = [
    opp.technicalSummary,
    ``,
    frameworks.length
      ? `**Verified Stack Detected:** ${frameworks.join(", ")}.`
      : `**Repository Context:** ${job.repositoryMeta?.description || "Source-backed engineering analysis."}`,
    ``,
    intel?.architecturePatterns?.length
      ? `**Architectural Patterns Observed:**\n${intel.architecturePatterns.map((p) => `- ${p}`).join("\n")}`
      : "",
    opp.recommendedDiagrams?.length
      ? `\n**Recommended Diagram:** ${opp.recommendedDiagrams.join("; ")}.`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const archSection: ArticleSection = {
    id: generateId(),
    kind: "architecture",
    heading: "Architecture Overview",
    content: archLines,
  };

  const implBullets = evidenceList.slice(0, 6).map((e) => {
    const ref = e.symbolName
      ? `\`${e.filePath}\` (symbol: \`${e.symbolName}\`${e.line ? `, line ${e.line}` : ""})`
      : `\`${e.filePath}\``;
    return `- **${ref}** — ${e.explanation}`;
  });

  const endpointBlock =
    endpoints.length > 0
      ? `\n\n**Detected API Endpoints:**\n${endpoints
          .map((ep) => `- \`${ep.method} ${ep.path}\` (defined in \`${ep.filePath}\`${ep.line ? `:${ep.line}` : ""})`)
          .join("\n")}`
      : "";

  const implSection: ArticleSection = {
    id: generateId(),
    kind: "implementation",
    heading: "Verified Implementation Walkthrough",
    content: [
      `Below are the concrete repository artifacts supporting this ${opp.articleType.toLowerCase()} (evidence status: **${opp.evidenceStatus}**):`,
      ``,
      ...(implBullets.length ? implBullets : ["- Review primary source files in the repository tree."]),
      endpointBlock,
      ``,
      `> **Code Excerpt Note:** To guarantee technical accuracy, Repo2Article never fabricates source lines. Paste the verified excerpt from \`${files[0] || "your primary module"}\`${symbols[0] ? ` around \`${symbols[0]}\`` : ""} right here before publishing.`,
    ]
      .filter((line) => line !== undefined)
      .join("\n"),
  };

  const walkthroughSteps = (opp.suggestedOutline || []).map(
    (step, idx) => `### Step ${idx + 1}: ${step}\nExplain how this layer connects to surrounding modules and why it satisfies the repository's requirements.`
  );

  const sections: ArticleSection[] = [introSection, archSection, implSection];

  if (controls.length !== "concise") {
    sections.push({
      id: generateId(),
      kind: "walkthrough",
      heading: "Step-by-Step Engineering Breakdown",
      content:
        walkthroughSteps.length > 0
          ? walkthroughSteps.join("\n\n")
          : `Break the implementation down into inputs, core processing boundaries, error handling, and verification tests.`,
    });
  }

  sections.push({
    id: generateId(),
    kind: "tradeoffs",
    heading: "Engineering Trade-Offs & Design Decisions",
    content: [
      `Every practical implementation trades off simplicity, flexibility, and operational overhead:`,
      ``,
      `- **Strength:** Clear separation of concerns backed by inspectable files (${files.slice(0, 3).map((f) => `\`${f}\``).join(", ") || "repository modules"}).`,
      `- **Trade-off:** Keeping dependencies lean improves maintainability and onboarding speed, though high-scale deployments may eventually require dedicated infrastructure.`,
      `- **Maintainability:** Pairing clear module boundaries with automated tests prevents regressions as the architecture evolves.`,
    ].join("\n"),
  });

  const limitations =
    opp.technicalLimitations && opp.technicalLimitations.length > 0
      ? opp.technicalLimitations.map((l) => `- ${l}`).join("\n")
      : `- Snapshot analysis reflects commit \`${commitShort}\`; verify runtime benchmarks separately before publishing numeric claims.`;

  sections.push({
    id: generateId(),
    kind: "limitations",
    heading: "Technical Limitations & Scope",
    content: [
      `Being transparent about scope separates credible engineering writing from marketing copy:`,
      ``,
      limitations,
      `- Avoid extrapolating performance percentages or scale limits unless measured in a reproducible benchmark.`,
    ].join("\n"),
  });

  if (controls.length === "deep-dive" || controls.seoLevel === "high") {
    const secondary = (opp.secondaryKeywords || []).slice(0, 2);
    sections.push({
      id: generateId(),
      kind: "faq",
      heading: "Frequently Asked Questions",
      content: [
        `**Q: Why focus on ${opp.primaryKeyword} using a real repository instead of a toy example?**`,
        `A: Real repositories expose authentic edge cases, dependency constraints, and file organization trade-offs that simplified tutorials skip.`,
        ``,
        secondary[0]
          ? `**Q: How does this relate to ${secondary[0]}?**\nA: It directly informs the module boundaries and implementation patterns documented in ${files[0] ? `\`${files[0]}\`` : "the codebase"}.`
          : `**Q: How can teams adapt this pattern to their own stack?**\nA: Reuse the boundary principles and evidence checks while swapping framework-specific adapters as needed.`,
      ].join("\n"),
    });
  }

  sections.push({
    id: generateId(),
    kind: "conclusion",
    heading: "Conclusion & Next Steps",
    content: [
      `Examining **${repoName}** at commit \`${commitShort}\` shows how disciplined architecture turns everyday implementation work into durable engineering knowledge around **${opp.primaryKeyword}**.`,
      ``,
      `**Recommended next steps before publishing:**`,
      `1. Paste verified code snippets from the cited repository files.`,
      `2. Add the suggested diagram(s) to make architecture flow immediately scannable.`,
      `3. Review the Quality Audit panel to confirm evidence coverage and SEO metadata.`,
    ].join("\n"),
  });

  return sections;
}

export function generateArticleDraft(
  job: AnalysisJob,
  opp: ArticleOpportunity,
  controlsInput?: Partial<ArticleWritingControls>
): ArticleDraft {
  const controls: ArticleWritingControls = {
    ...DEFAULT_CONTROLS,
    depth: opp.difficulty,
    ...controlsInput,
  };

  const repoName = job.repositoryMeta?.fullName || job.repositoryUrl;
  const sections = buildSections(job, opp, controls);
  const evidencePaths = Array.from(new Set(opp.evidence.map((e) => e.filePath)));
  const evidenceSymbols = Array.from(
    new Set(opp.evidence.map((e) => e.symbolName).filter((s): s is string => Boolean(s)))
  );

  const seoTitle =
    opp.title.toLowerCase().includes(opp.primaryKeyword.toLowerCase())
      ? sanitizeUntrustedText(opp.title, 70)
      : sanitizeUntrustedText(`${opp.title} (${opp.primaryKeyword})`, 70);

  const seoMeta: ArticleSeoMeta = {
    seoTitle,
    metaDescription: buildMetaDescription(opp, repoName),
    slug: createSlug(opp.primaryKeyword || opp.title),
    primaryKeyword: opp.primaryKeyword,
    secondaryKeywords: opp.secondaryKeywords || [],
    internalLinks: (job.opportunities || [])
      .filter((other) => other.id !== opp.id)
      .slice(0, 3)
      .map((other) => other.title),
    externalReferences: (opp.githubReferences || []).slice(0, 4).map((r) => ({
      label: r.label,
      url: r.url,
    })),
  };

  const now = new Date().toISOString();
  const audit = auditArticleDraft({
    title: opp.title,
    sections,
    seoMeta,
    controls,
    evidencePaths,
    evidenceSymbols,
  });

  return {
    id: generateId(),
    jobId: job.id,
    opportunityId: opp.id,
    repositoryName: repoName,
    repositoryUrl: job.repositoryUrl,
    commitSha: job.commitSha,
    title: opp.title,
    status: "draft",
    controls,
    sections,
    seoMeta,
    evidencePaths,
    evidenceSymbols,
    generationSource: "deterministic-evidence",
    audit,
    revision: 1,
    createdAt: now,
    updatedAt: now,
  };
}

export function regenerateSingleSection(
  draft: ArticleDraft,
  sectionId: string,
  job?: AnalysisJob,
  opp?: ArticleOpportunity
): ArticleSection[] {
  const target = draft.sections.find((s) => s.id === sectionId);
  if (!target) return draft.sections;

  if (job && opp) {
    const fresh = buildSections(job, opp, draft.controls);
    const match = fresh.find((s) => s.kind === target.kind);
    if (match) {
      return draft.sections.map((s) =>
        s.id === sectionId ? { ...s, heading: match.heading, content: match.content } : s
      );
    }
  }

  // Fallback refresh preserving verified file/symbol refs
  const fileNote = draft.evidencePaths.slice(0, 3).map((f) => `\`${f}\``).join(", ");
  const refreshedContent = `${target.content}\n\n*Refined focus (${draft.controls.tone} tone, ${draft.controls.depth.toLowerCase()} depth): anchor claims directly in ${fileNote || "verified source modules"} and highlight concrete constraints.*`;

  return draft.sections.map((s) =>
    s.id === sectionId ? { ...s, content: refreshedContent } : s
  );
}

export function exportDraftAsMarkdown(draft: ArticleDraft): string {
  const fm = [
    "---",
    `title: "${draft.seoMeta.seoTitle.replace(/"/g, "'")}"`,
    `description: "${draft.seoMeta.metaDescription.replace(/"/g, "'")}"`,
    `slug: "${draft.seoMeta.slug}"`,
    `primary_keyword: "${draft.seoMeta.primaryKeyword.replace(/"/g, "'")}"`,
    `repository: "${draft.repositoryName}"`,
    draft.commitSha ? `commit: "${draft.commitSha.slice(0, 7)}"` : null,
    `status: "${draft.status}"`,
    "---",
    "",
  ]
    .filter((line) => line !== null)
    .join("\n");

  const body = draft.sections
    .map((s) => `## ${s.heading}\n\n${s.content}`)
    .join("\n\n");

  const refs =
    draft.seoMeta.externalReferences.length > 0
      ? `\n\n## References\n\n${draft.seoMeta.externalReferences
          .map((r) => `- [${r.label}](${r.url})`)
          .join("\n")}`
      : "";

  return `${fm}# ${draft.title}\n\n${body}${refs}\n`;
}

export function exportDraftAsHtml(draft: ArticleDraft): string {
  const sectionHtml = draft.sections
    .map((s) => {
      const paragraphs = s.content
        .split(/\n\n+/)
        .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
        .join("\n");
      return `<section>\n<h2>${escapeHtml(s.heading)}</h2>\n${paragraphs}\n</section>`;
    })
    .join("\n\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(draft.seoMeta.seoTitle)}</title>
<meta name="description" content="${escapeHtml(draft.seoMeta.metaDescription)}" />
<meta name="keywords" content="${escapeHtml([draft.seoMeta.primaryKeyword, ...draft.seoMeta.secondaryKeywords].join(", "))}" />
<style>
  body { font-family: system-ui, -apple-system, sans-serif; max-width: 760px; margin: 40px auto; padding: 0 20px; line-height: 1.65; color: #111827; }
  h1 { font-size: 2rem; margin-bottom: 0.5rem; }
  h2 { font-size: 1.35rem; margin-top: 2rem; border-bottom: 1px solid #e5e7eb; padding-bottom: 0.25rem; }
  .meta { color: #6b7280; font-size: 0.875rem; margin-bottom: 2rem; }
</style>
</head>
<body>
<article>
<h1>${escapeHtml(draft.title)}</h1>
<p class="meta">Repository: ${escapeHtml(draft.repositoryName)} · Keyword: ${escapeHtml(draft.seoMeta.primaryKeyword)} · ${draft.audit.wordCount} words</p>
${sectionHtml}
</article>
</body>
</html>`;
}
