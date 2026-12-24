/**
 * Executive Report & DOCX Exporter
 * Generates genuine binary DOCX documents (via `docx`), Markdown, and
 * print-ready PDF-style HTML reports for both individual Article Drafts and
 * the consolidated Master Project Intelligence Report.
 */

import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import type {
  AnalysisJob,
  ArticleDraft,
  ContentStrategyItem,
  CrossRepoInsight,
} from "../types";
import type { RiskScenario } from "../intelligence/scenarios";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface MasterReportData {
  generatedAt: string;
  jobs: AnalysisJob[];
  drafts: ArticleDraft[];
  strategy: ContentStrategyItem[];
  crossRepoInsights: CrossRepoInsight[];
  scenarios: RiskScenario[];
}

/**
 * Generates a real binary .docx Buffer for an individual ArticleDraft.
 */
export async function exportDraftAsDocx(draft: ArticleDraft): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      text: draft.title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 200 },
    }),
    new Paragraph({
      spacing: { after: 240 },
      children: [
        new TextRun({ text: "Repository: ", bold: true }),
        new TextRun(`${draft.repositoryName}   |   `),
        new TextRun({ text: "Keyword: ", bold: true }),
        new TextRun(`${draft.seoMeta.primaryKeyword}   |   `),
        new TextRun({ text: "Audit Score: ", bold: true }),
        new TextRun(`${draft.audit.overallScore}/100`),
      ],
    }),
    new Paragraph({
      text: "SEO Metadata",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 160, after: 80 },
    }),
    new Paragraph({ text: `SEO Title: ${draft.seoMeta.seoTitle}` }),
    new Paragraph({ text: `Meta Description: ${draft.seoMeta.metaDescription}` }),
    new Paragraph({ text: `URL Slug: /${draft.seoMeta.slug}`, spacing: { after: 200 } }),
  ];

  for (const section of draft.sections) {
    children.push(
      new Paragraph({
        text: section.heading,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 100 },
      })
    );
    for (const block of section.content.split(/\n\n+/)) {
      children.push(
        new Paragraph({
          text: block.replace(/\*\*/g, "").trim(),
          spacing: { after: 100 },
        })
      );
    }
  }

  if (draft.seoMeta.externalReferences.length > 0) {
    children.push(
      new Paragraph({
        text: "Verified Repository References",
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 100 },
      })
    );
    for (const ref of draft.seoMeta.externalReferences) {
      children.push(new Paragraph({ text: `• ${ref.label} — ${ref.url}` }));
    }
  }

  const doc = new Document({
    creator: "Repo2Article AI · Cloud Dynasty",
    title: draft.title,
    description: draft.seoMeta.metaDescription,
    sections: [{ children }],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}

/**
 * Generates a real binary .docx Buffer for the consolidated Master Intelligence Report.
 */
export async function exportMasterReportAsDocx(data: MasterReportData): Promise<Buffer> {
  const completed = data.jobs.filter((j) => j.status === "COMPLETED");
  const totalOpps = completed.reduce((s, j) => s + j.opportunities.length, 0);

  const children: Paragraph[] = [
    new Paragraph({
      text: "Repo2Article AI — Master Intelligence Report",
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
    }),
    new Paragraph({
      text: `Cloud Dynasty · Generated ${data.generatedAt}`,
      spacing: { after: 240 },
    }),
    new Paragraph({ text: "1. Executive Overview", heading: HeadingLevel.HEADING_1 }),
    new Paragraph({
      text: `Completed Analyses: ${completed.length} | Article Opportunities: ${totalOpps} | Draft Articles: ${data.drafts.length} | Roadmap Items: ${data.strategy.length}`,
      spacing: { after: 200 },
    }),
  ];

  children.push(new Paragraph({ text: "2. Analyzed Repositories & Opportunities", heading: HeadingLevel.HEADING_1 }));
  for (const job of completed) {
    const repoName = job.repositoryMeta?.fullName || job.repositoryUrl;
    children.push(
      new Paragraph({
        text: `${repoName} (${job.mode === "demo" ? "Demo Sample" : "Live"} · commit ${job.commitSha?.slice(0, 7) || "n/a"})`,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 160, after: 60 },
      })
    );
    if (job.intelligenceSummary?.frameworks.length) {
      children.push(
        new Paragraph({ text: `Frameworks: ${job.intelligenceSummary.frameworks.join(", ")}` })
      );
    }
    for (const opp of job.opportunities) {
      children.push(
        new Paragraph({
          text: `• ${opp.title} | Keyword: ${opp.primaryKeyword} | ${opp.articleType} | ${opp.difficulty} [${opp.evidenceStatus}]`,
        })
      );
    }
  }

  if (data.crossRepoInsights.length > 0) {
    children.push(new Paragraph({ text: "3. Cross-Repository Intelligence", heading: HeadingLevel.HEADING_1, spacing: { before: 220 } }));
    for (const ins of data.crossRepoInsights) {
      children.push(new Paragraph({ text: `• ${ins.title} — ${ins.description}` }));
    }
  }

  children.push(new Paragraph({ text: "4. Operational Scenarios & Audit", heading: HeadingLevel.HEADING_1, spacing: { before: 220 } }));
  for (const sc of data.scenarios) {
    children.push(
      new Paragraph({
        text: `• [${sc.severity.toUpperCase()} / ${sc.status}] ${sc.title}: ${sc.mitigation}`,
      })
    );
  }

  const doc = new Document({
    creator: "Repo2Article AI · Cloud Dynasty",
    title: "Repo2Article AI — Master Intelligence Report",
    sections: [{ children }],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}

export function exportMasterReportAsMarkdown(data: MasterReportData): string {
  const completed = data.jobs.filter((j) => j.status === "COMPLETED");
  const lines: string[] = [
    `# Repo2Article AI — Master Intelligence Report`,
    ``,
    `Generated: ${data.generatedAt}`,
    ``,
    `## Executive Overview`,
    `- Completed Analyses: ${completed.length}`,
    `- Article Opportunities: ${completed.reduce((s, j) => s + j.opportunities.length, 0)}`,
    `- Draft Articles: ${data.drafts.length}`,
    `- Content Strategy Items: ${data.strategy.length}`,
    ``,
    `## Analyzed Repositories`,
  ];

  for (const job of completed) {
    lines.push(`\n### ${job.repositoryMeta?.fullName || job.repositoryUrl}`);
    lines.push(`- Mode: ${job.mode || "live"} | Commit: ${job.commitSha?.slice(0, 7) || "—"}`);
    if (job.intelligenceSummary?.frameworks.length) {
      lines.push(`- Stack: ${job.intelligenceSummary.frameworks.join(", ")}`);
    }
    lines.push(`- Opportunities (${job.opportunities.length}):`);
    for (const opp of job.opportunities) {
      lines.push(`  - **${opp.title}** (\`${opp.primaryKeyword}\`) — ${opp.articleType} · ${opp.difficulty} [${opp.evidenceStatus}]`);
    }
  }

  if (data.crossRepoInsights.length > 0) {
    lines.push(`\n## Cross-Repository Intelligence`);
    for (const ins of data.crossRepoInsights) {
      lines.push(`- **${ins.title}**: ${ins.description}`);
    }
  }

  lines.push(`\n## Operational Risk Scenarios`);
  for (const sc of data.scenarios) {
    lines.push(`- **[${sc.severity.toUpperCase()} / ${sc.status}] ${sc.title}**: ${sc.mitigation}`);
  }

  return lines.join("\n") + "\n";
}

export function exportMasterReportAsHtml(data: MasterReportData): string {
  const completed = data.jobs.filter((j) => j.status === "COMPLETED");
  const repoSections = completed
    .map((job) => {
      const name = escapeHtml(job.repositoryMeta?.fullName || job.repositoryUrl);
      const rows = job.opportunities
        .map(
          (o) =>
            `<tr><td>${escapeHtml(o.title)}<br/><small>${escapeHtml(o.primaryKeyword)}</small></td><td>${escapeHtml(o.articleType)}</td><td>${escapeHtml(o.difficulty)}</td><td>${escapeHtml(o.evidenceStatus)}</td></tr>`
        )
        .join("");
      return `<section><h2>${name}</h2><table><thead><tr><th>Topic / Keyword</th><th>Type</th><th>Difficulty</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></section>`;
    })
    .join("");

  const scenarioItems = data.scenarios
    .map(
      (s) =>
        `<li><strong>[${escapeHtml(s.severity.toUpperCase())}] ${escapeHtml(s.title)}</strong>: ${escapeHtml(s.mitigation)}</li>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Repo2Article AI — Master Intelligence Report</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; max-width: 900px; margin: 32px auto; padding: 0 24px; color: #111827; line-height: 1.5; }
  h1 { font-size: 1.9rem; margin-bottom: 4px; }
  h2 { font-size: 1.25rem; margin-top: 28px; border-bottom: 1px solid #d1d5db; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 0.875rem; }
  th, td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; vertical-align: top; }
  th { background: #f3f4f6; }
  small { color: #6b7280; }
  @media print { .no-print { display: none; } body { margin: 0; } }
</style>
</head>
<body>
<button class="no-print" onclick="window.print()" style="margin-bottom:16px;padding:8px 14px;cursor:pointer;">Print / Save as PDF</button>
<h1>Repo2Article AI — Master Intelligence Report</h1>
<p><small>Cloud Dynasty · Generated ${escapeHtml(data.generatedAt)}</small></p>
<p><strong>Completed Analyses:</strong> ${completed.length} · <strong>Drafts:</strong> ${data.drafts.length} · <strong>Strategy Items:</strong> ${data.strategy.length}</p>
${repoSections || "<p>No completed analyses yet.</p>"}
<h2>Operational Risk Scenarios</h2>
<ul>${scenarioItems}</ul>
</body>
</html>`;
}
