/**
 * Publishing Integration Payload Formatters (WordPress, Medium, Notion)
 * Generates verified API-ready payloads from an ArticleDraft so users can
 * copy/export straight into publishing workflows without storing external
 * credentials in the browser.
 */

import type { ArticleDraft } from "../types";
import { exportDraftAsHtml, exportDraftAsMarkdown } from "../articles/generator";

export function toWordPressPayload(draft: ArticleDraft) {
  return {
    title: draft.title,
    slug: draft.seoMeta.slug,
    status: "draft",
    excerpt: draft.seoMeta.metaDescription,
    content: exportDraftAsHtml(draft),
    meta: {
      seo_title: draft.seoMeta.seoTitle,
      seo_description: draft.seoMeta.metaDescription,
      primary_keyword: draft.seoMeta.primaryKeyword,
      source_repository: draft.repositoryUrl,
    },
  };
}

export function toMediumPayload(draft: ArticleDraft) {
  return {
    title: draft.title,
    contentFormat: "markdown",
    content: exportDraftAsMarkdown(draft),
    canonicalUrl: draft.repositoryUrl,
    tags: [draft.seoMeta.primaryKeyword, ...draft.seoMeta.secondaryKeywords]
      .slice(0, 5)
      .map((t) => t.slice(0, 25)),
    publishStatus: "draft",
  };
}

export function toNotionBlocksPayload(draft: ArticleDraft) {
  const children: Array<Record<string, unknown>> = [
    {
      object: "block",
      type: "callout",
      callout: {
        rich_text: [
          {
            type: "text",
            text: {
              content: `Repository: ${draft.repositoryName} · Keyword: ${draft.seoMeta.primaryKeyword} · Audit Score: ${draft.audit.overallScore}/100`,
            },
          },
        ],
      },
    },
  ];

  for (const section of draft.sections) {
    children.push({
      object: "block",
      type: "heading_2",
      heading_2: {
        rich_text: [{ type: "text", text: { content: section.heading.slice(0, 200) } }],
      },
    });
    children.push({
      object: "block",
      type: "paragraph",
      paragraph: {
        rich_text: [{ type: "text", text: { content: section.content.slice(0, 1900) } }],
      },
    });
  }

  return {
    properties: {
      Name: { title: [{ text: { content: draft.title.slice(0, 200) } }] },
      Slug: { rich_text: [{ text: { content: draft.seoMeta.slug } }] },
      Status: { select: { name: draft.status } },
    },
    children,
  };
}
