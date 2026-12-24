/**
 * Project Knowledge Graph Builder
 * Constructs real, traceable nodes and edges linking Repositories, Frameworks,
 * Architecture Patterns, Article Opportunities, and Generated Drafts.
 */

import type { AnalysisJob, ArticleDraft } from "../types";

export type KnowledgeNodeKind =
  | "repository"
  | "framework"
  | "pattern"
  | "opportunity"
  | "draft";

export interface KnowledgeNode {
  id: string;
  label: string;
  kind: KnowledgeNodeKind;
  x: number;
  y: number;
  detail?: string;
}

export interface KnowledgeEdge {
  from: string;
  to: string;
  relation: string;
}

export interface ProjectKnowledgeGraph {
  nodes: KnowledgeNode[];
  edges: KnowledgeEdge[];
  width: number;
  height: number;
}

const COLUMN_X: Record<KnowledgeNodeKind, number> = {
  repository: 110,
  framework: 310,
  pattern: 520,
  opportunity: 740,
  draft: 950,
};

export function buildKnowledgeGraph(
  jobs: AnalysisJob[],
  drafts: ArticleDraft[]
): ProjectKnowledgeGraph {
  const completed = jobs.filter((j) => j.status === "COMPLETED");
  const latestByRepo = new Map<string, AnalysisJob>();
  for (const j of completed) {
    const k = (j.repositoryMeta?.fullName || j.repositoryUrl).toLowerCase();
    if (!latestByRepo.has(k)) latestByRepo.set(k, j);
  }
  const uniqueJobs = Array.from(latestByRepo.values()).slice(0, 4);

  const nodeMap = new Map<string, Omit<KnowledgeNode, "x" | "y">>();
  const edgeKeys = new Set<string>();
  const edges: KnowledgeEdge[] = [];

  const addNode = (id: string, label: string, kind: KnowledgeNodeKind, detail?: string) => {
    if (!nodeMap.has(id)) {
      nodeMap.set(id, { id, label: truncate(label, 26), kind, detail });
    }
  };
  const addEdge = (from: string, to: string, relation: string) => {
    if (!nodeMap.has(from) || !nodeMap.has(to)) return;
    const key = `${from}->${to}:${relation}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ from, to, relation });
  };

  for (const job of uniqueJobs) {
    const repoLabel = job.repositoryMeta?.name || job.repositoryUrl.split("/").pop() || "repo";
    const repoId = `repo:${job.id}`;
    addNode(repoId, repoLabel, "repository", job.repositoryMeta?.fullName || job.repositoryUrl);

    for (const fw of (job.intelligenceSummary?.frameworks || []).slice(0, 5)) {
      const fwId = `fw:${fw.toLowerCase()}`;
      addNode(fwId, fw, "framework", `Verified manifest dependency`);
      addEdge(repoId, fwId, "uses");
    }

    for (const pat of (job.intelligenceSummary?.architecturePatterns || []).slice(0, 5)) {
      const patId = `pat:${pat.toLowerCase()}`;
      addNode(patId, pat, "pattern", "Verified architecture pattern");
      addEdge(repoId, patId, "implements");
    }

    for (const opp of job.opportunities.slice(0, 6)) {
      const oppId = `opp:${opp.id}`;
      addNode(oppId, opp.primaryKeyword, "opportunity", opp.title);
      // Connect opportunity from matching pattern or directly from repo
      const matchedPat = (job.intelligenceSummary?.architecturePatterns || [])
        .slice(0, 5)
        .find((p) => {
          const token = p.toLowerCase().split(" ")[0];
          return (
            token.length >= 4 &&
            `${opp.title} ${opp.technicalSummary}`.toLowerCase().includes(token)
          );
        });
      if (matchedPat) {
        addEdge(`pat:${matchedPat.toLowerCase()}`, oppId, "inspires");
      } else {
        addEdge(repoId, oppId, "surfaces");
      }
    }
  }

  for (const draft of drafts.slice(0, 6)) {
    const draftId = `draft:${draft.id}`;
    addNode(draftId, draft.seoMeta.slug, "draft", `${draft.title} (Audit ${draft.audit.overallScore}/100)`);
    const oppId = `opp:${draft.opportunityId}`;
    if (nodeMap.has(oppId)) {
      addEdge(oppId, draftId, "drafted_as");
    }
  }

  // Assign clean vertical coordinates per column
  const byKind: Record<KnowledgeNodeKind, Array<Omit<KnowledgeNode, "x" | "y">>> = {
    repository: [],
    framework: [],
    pattern: [],
    opportunity: [],
    draft: [],
  };
  for (const n of Array.from(nodeMap.values())) {
    byKind[n.kind].push(n);
  }

  const maxRows = Math.max(
    1,
    byKind.repository.length,
    byKind.framework.length,
    byKind.pattern.length,
    byKind.opportunity.length,
    byKind.draft.length
  );
  const height = Math.max(320, maxRows * 68 + 80);
  const nodes: KnowledgeNode[] = [];

  (Object.keys(byKind) as KnowledgeNodeKind[]).forEach((kind) => {
    const list = byKind[kind];
    const spacing = height / (list.length + 1);
    list.forEach((item, idx) => {
      nodes.push({
        ...item,
        x: COLUMN_X[kind],
        y: Math.round(spacing * (idx + 1)),
      });
    });
  });

  return { nodes, edges, width: 1060, height };
}

function truncate(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

export function buildKnowledgeGraphMermaid(graph: ProjectKnowledgeGraph): string {
  const safeId = (raw: string) =>
    "n_" + raw.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 40);
  const safeLabel = (raw: string) =>
    raw.replace(/"/g, "'").replace(/[\r\n]+/g, " ").trim();

  const lines: string[] = ["flowchart LR"];
  for (const node of graph.nodes) {
    const id = safeId(node.id);
    const label = safeLabel(node.label);
    if (node.kind === "repository") {
      lines.push(`  ${id}[["${label}"]]`);
    } else if (node.kind === "draft") {
      lines.push(`  ${id}(["${label}"])`);
    } else {
      lines.push(`  ${id}["${label}"]`);
    }
  }
  for (const edge of graph.edges) {
    lines.push(`  ${safeId(edge.from)} -->|${safeLabel(edge.relation)}| ${safeId(edge.to)}`);
  }
  if (graph.nodes.length === 0) {
    lines.push('  empty["No completed analyses yet"]');
  }
  return lines.join("\n");
}

