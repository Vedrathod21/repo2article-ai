/**
 * Article Quality Auditor
 * Evaluates generated/edited technical drafts across 6 transparent, rule-based
 * dimensions: evidence coverage, readability, originality, structure, SEO, and
 * completeness.
 */

import type {
  ArticleDraft,
  ArticleQualityAudit,
  ArticleSection,
  ArticleSeoMeta,
  ArticleWritingControls,
  QualityAuditDimension,
} from "../types";

const TARGET_WORDS: Record<ArticleWritingControls["length"], number> = {
  concise: 650,
  standard: 1100,
  "deep-dive": 1650,
};

export function auditArticleDraft(params: {
  title: string;
  sections: ArticleSection[];
  seoMeta: ArticleSeoMeta;
  controls: ArticleWritingControls;
  evidencePaths: string[];
  evidenceSymbols: string[];
}): ArticleQualityAudit {
  const { title, sections, seoMeta, controls, evidencePaths, evidenceSymbols } = params;

  const fullText = [title, ...sections.map((s) => `${s.heading}\n${s.content}`)].join("\n\n");
  const lowerText = fullText.toLowerCase();
  const words = fullText
    .replace(/[#*`>_~\[\]()]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const wordCount = words.length;
  const estimatedReadMinutes = Math.max(1, Math.round(wordCount / 220));

  const recommendations: string[] = [];

  // 1. Evidence coverage
  const trackedEvidence = [...evidencePaths.slice(0, 8), ...evidenceSymbols.slice(0, 6)];
  let hits = 0;
  for (const item of trackedEvidence) {
    if (lowerText.includes(item.toLowerCase())) hits += 1;
  }
  const evidenceCoverageRatio =
    trackedEvidence.length > 0 ? Math.min(1, hits / trackedEvidence.length) : 1;
  const evidenceScore = Math.round(
    trackedEvidence.length > 0 ? 35 + evidenceCoverageRatio * 65 : 70
  );
  if (evidenceCoverageRatio < 0.6 && trackedEvidence.length > 0) {
    recommendations.push(
      "Reference more verified repository files or symbol names inside the implementation walkthrough."
    );
  }

  // 2. Readability (sentence length & paragraph cadence)
  const sentences = fullText
    .replace(/```[\s\S]*?```/g, " ")
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);
  const avgSentenceWords =
    sentences.length > 0
      ? sentences.reduce((sum, s) => sum + s.split(/\s+/).length, 0) / sentences.length
      : 16;
  let readabilityScore = 92;
  if (avgSentenceWords > 28) {
    readabilityScore = 62;
    recommendations.push("Break up long sentences (average exceeds 28 words) for easier scanning.");
  } else if (avgSentenceWords > 22) {
    readabilityScore = 78;
  } else if (avgSentenceWords < 8) {
    readabilityScore = 74;
  }

  // 3. Originality & differentiation (trade-offs, limitations, non-generic markers)
  const hasTradeoffs = sections.some((s) => s.kind === "tradeoffs" || /trade-?off|pros|cons/i.test(s.heading));
  const hasLimitations = sections.some((s) => s.kind === "limitations" || /limit/i.test(s.heading));
  const hasRepoSpecific = trackedEvidence.some((e) => lowerText.includes(e.toLowerCase()));
  let originalityScore = 45;
  if (hasTradeoffs) originalityScore += 20;
  if (hasLimitations) originalityScore += 20;
  if (hasRepoSpecific) originalityScore += 15;
  if (!hasTradeoffs) recommendations.push("Add a Trade-offs section comparing design choices and alternatives.");
  if (!hasLimitations) recommendations.push("Include explicit Technical Limitations to strengthen engineering credibility.");

  // 4. Structure
  const sectionKinds = new Set(sections.map((s) => s.kind));
  const requiredCount = ["intro", "architecture", "implementation", "conclusion"].filter((k) =>
    sectionKinds.has(k as ArticleSection["kind"])
  ).length;
  const hasFaq = sectionKinds.has("faq") || sections.some((s) => /faq|question/i.test(s.heading));
  const structureScore = Math.min(100, requiredCount * 20 + (hasFaq ? 15 : 0) + (sections.length >= 6 ? 5 : 0));
  if (!hasFaq) recommendations.push("Consider adding a short FAQ section to capture long-tail search queries.");

  // 5. SEO Quality
  const pk = seoMeta.primaryKeyword.toLowerCase().trim();
  let seoScore = 20;
  if (pk && seoMeta.seoTitle.toLowerCase().includes(pk)) seoScore += 20;
  else if (pk) recommendations.push(`Include the primary keyword "${seoMeta.primaryKeyword}" in the SEO title.`);

  if (pk && seoMeta.metaDescription.toLowerCase().includes(pk)) seoScore += 15;
  else if (pk) recommendations.push("Mention the primary keyword naturally inside the meta description.");

  if (seoMeta.metaDescription.length >= 110 && seoMeta.metaDescription.length <= 165) seoScore += 20;
  else recommendations.push("Aim for a meta description between 110 and 165 characters.");

  if (seoMeta.slug && /^[a-z0-9-]+$/.test(seoMeta.slug)) seoScore += 10;
  const introText = (sections[0]?.content || "").toLowerCase();
  if (pk && introText.includes(pk)) seoScore += 15;
  else if (pk) recommendations.push("Introduce the primary keyword early in the opening section.");

  // 6. Completeness vs target word count
  const target = TARGET_WORDS[controls.length] || 1000;
  const ratio = wordCount / target;
  const completenessScore = Math.round(
    ratio >= 0.85 ? 100 : Math.max(25, (ratio / 0.85) * 100)
  );
  if (ratio < 0.75) {
    recommendations.push(
      `Draft is ${wordCount} words vs ~${target}-word target for "${controls.length}" mode; expand implementation details.`
    );
  }

  const dimensions: QualityAuditDimension[] = [
    {
      key: "evidence",
      label: "Evidence Coverage",
      score: evidenceScore,
      note:
        trackedEvidence.length > 0
          ? `${hits}/${trackedEvidence.length} tracked repository files/symbols referenced`
          : "No code symbols tracked",
    },
    {
      key: "readability",
      label: "Readability",
      score: readabilityScore,
      note: `~${Math.round(avgSentenceWords)} words/sentence avg`,
    },
    {
      key: "originality",
      label: "Originality & Depth",
      score: Math.min(100, originalityScore),
      note: hasTradeoffs && hasLimitations ? "Includes trade-offs & limitations" : "Missing trade-off/limitation nuance",
    },
    {
      key: "structure",
      label: "Structure",
      score: structureScore,
      note: `${sections.length} structured sections${hasFaq ? " incl. FAQ" : ""}`,
    },
    {
      key: "seo",
      label: "SEO Readiness",
      score: Math.min(100, seoScore),
      note: `Meta ${seoMeta.metaDescription.length} chars · slug validated`,
    },
    {
      key: "completeness",
      label: "Completeness",
      score: completenessScore,
      note: `${wordCount} words (~${estimatedReadMinutes} min read)`,
    },
  ];

  const overallScore = Math.round(
    dimensions.reduce((sum, d) => sum + d.score, 0) / dimensions.length
  );

  return {
    overallScore,
    wordCount,
    estimatedReadMinutes,
    evidenceCoverageRatio,
    dimensions,
    recommendations: recommendations.slice(0, 6),
    auditedAt: new Date().toISOString(),
  };
}

export function refreshDraftAudit(draft: ArticleDraft): ArticleDraft {
  return {
    ...draft,
    audit: auditArticleDraft({
      title: draft.title,
      sections: draft.sections,
      seoMeta: draft.seoMeta,
      controls: draft.controls,
      evidencePaths: draft.evidencePaths,
      evidenceSymbols: draft.evidenceSymbols,
    }),
  };
}
