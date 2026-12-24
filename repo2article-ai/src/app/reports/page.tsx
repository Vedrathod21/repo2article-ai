"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { KnowledgeNodeKind, ProjectKnowledgeGraph } from "@/lib/intelligence/knowledge-graph";
import type { RiskScenario } from "@/lib/intelligence/scenarios";
import type { CrossRepoInsight } from "@/lib/types";

interface ReportsResponse {
  generatedAt: string;
  summary: {
    completedAnalyses: number;
    totalOpportunities: number;
    totalDrafts: number;
    totalStrategyItems: number;
  };
  systemAudit?: {
    githubTokenConfigured: boolean;
    aiProviderConfigured: boolean;
    seoProviderConfigured: boolean;
    databaseConfigured: boolean;
    demoModeForced: boolean;
    storageMode: string;
    modulesOnline: number;
    exportFormats: string[];
  };
  knowledgeGraph: ProjectKnowledgeGraph;
  mermaid?: string;
  scenarios: RiskScenario[];
  crossRepoInsights: CrossRepoInsight[];
}

const NODE_COLORS: Record<KnowledgeNodeKind, { fill: string; stroke: string; text: string }> = {
  repository: { fill: "#101827", stroke: "#C8A96B", text: "#F4F3EF" },
  framework: { fill: "#0F1B2E", stroke: "#315D91", text: "#D9E0E8" },
  pattern: { fill: "#18152C", stroke: "#6550A0", text: "#D9E0E8" },
  opportunity: { fill: "#101827", stroke: "#AAB7C8", text: "#F4F3EF" },
  draft: { fill: "#0C211C", stroke: "#34D399", text: "#D1FAE5" },
};

export default function ReportsPage() {
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [copiedMermaid, setCopiedMermaid] = useState(false);

  useEffect(() => {
    fetch("/api/reports")
      .then((r) => r.json())
      .then((d: ReportsResponse) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const nodeMap = new Map((data?.knowledgeGraph.nodes || []).map((n) => [n.id, n]));
  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) : null;

  const statusBadge = (status: RiskScenario["status"]) =>
    status === "mitigated"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : status === "attention"
      ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
      : "border-rose-500/30 bg-rose-500/10 text-rose-300";

  return (
    <div>
      <header className="mb-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          10 · Executive Reports & Knowledge Graph
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory md:text-5xl">
          Intelligence Reports
        </h1>
        <p className="mt-3 max-w-2xl text-cd-muted">
          Consolidated project knowledge graph, grounded operational risk
          scenarios, and downloadable DOCX, Markdown, and print-ready PDF
          executive reports generated from your live workspace data.
        </p>
      </header>

      {/* Export Center Bar */}
      <div className="cd-card mb-8 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="font-heading text-xl text-cd-ivory">
            Master Intelligence Report
          </h2>
          <p className="mt-0.5 text-xs text-cd-muted">
            Exports all completed repository analyses, opportunities, cross-repo
            insights, and risk scenarios.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/reports?format=docx"
            className="cd-btn-primary px-4 py-2 text-xs font-medium"
          >
            Download DOCX
          </a>
          <a
            href="/api/reports?format=markdown"
            className="cd-btn-outline px-4 py-2 text-xs"
          >
            Markdown (.md)
          </a>
          <a
            href="/api/reports?format=html"
            target="_blank"
            rel="noopener noreferrer"
            className="cd-btn-outline px-4 py-2 text-xs"
          >
            Print / Save PDF
          </a>
          <a
            href="/api/reports?format=mermaid"
            className="cd-btn-outline px-4 py-2 text-xs"
          >
            Mermaid (.mmd)
          </a>
          {data?.mermaid && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(data.mermaid || "").catch(() => {});
                setCopiedMermaid(true);
                setTimeout(() => setCopiedMermaid(false), 1500);
              }}
              className="cd-btn-outline px-4 py-2 text-xs"
            >
              {copiedMermaid ? "Copied Graph" : "Copy Mermaid"}
            </button>
          )}
          <a
            href="/api/reports"
            target="_blank"
            rel="noopener noreferrer"
            className="cd-btn-outline px-4 py-2 text-xs"
          >
            JSON
          </a>
        </div>
      </div>

      {loading || !data ? (
        <p className="text-cd-muted">Loading executive intelligence…</p>
      ) : (
        <div className="space-y-8">
          {/* Summary Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="cd-card p-5">
              <p className="font-mono text-[10px] uppercase text-cd-muted">
                Completed Analyses
              </p>
              <p className="mt-2 font-heading text-3xl text-cd-ivory">
                {data.summary.completedAnalyses}
              </p>
            </div>
            <div className="cd-card p-5">
              <p className="font-mono text-[10px] uppercase text-cd-muted">
                Opportunities Mapped
              </p>
              <p className="mt-2 font-heading text-3xl text-cd-gold">
                {data.summary.totalOpportunities}
              </p>
            </div>
            <div className="cd-card p-5">
              <p className="font-mono text-[10px] uppercase text-cd-muted">
                Graph Nodes / Edges
              </p>
              <p className="mt-2 font-heading text-3xl text-cd-silver">
                {data.knowledgeGraph.nodes.length} / {data.knowledgeGraph.edges.length}
              </p>
            </div>
            <div className="cd-card p-5">
              <p className="font-mono text-[10px] uppercase text-cd-muted">
                Drafts / Roadmap
              </p>
              <p className="mt-2 font-heading text-3xl text-emerald-400">
                {data.summary.totalDrafts} / {data.summary.totalStrategyItems}
              </p>
            </div>
          </div>

          {/* Interactive SVG Knowledge Graph */}
          <section className="cd-card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-2xl text-cd-ivory">
                  Project Knowledge Graph
                </h2>
                <p className="mt-0.5 text-xs text-cd-muted">
                  Live relationships linking analyzed repositories, frameworks,
                  architecture patterns, article opportunities, and drafts.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 font-mono text-[10px] uppercase text-cd-muted">
                <span className="text-cd-gold">■ Repo</span>
                <span className="text-[#5a8bc7]">■ Stack</span>
                <span className="text-[#9580d1]">■ Pattern</span>
                <span className="text-cd-platinum">■ Topic</span>
                <span className="text-emerald-400">■ Draft</span>
              </div>
            </div>

            {data.knowledgeGraph.nodes.length === 0 ? (
              <div className="rounded-lg border border-cd-border bg-cd-midnight/50 p-10 text-center text-sm text-cd-muted">
                No graph nodes yet.{" "}
                <Link href="/analyze" className="text-cd-gold hover:underline">
                  Analyze a repository
                </Link>{" "}
                to visualize real code-to-article relationships.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border border-cd-border bg-cd-midnight/70 p-2">
                  <svg
                    viewBox={`0 0 ${data.knowledgeGraph.width} ${data.knowledgeGraph.height}`}
                    className="min-w-[820px] w-full h-auto"
                    role="img"
                    aria-label="Project knowledge graph"
                  >
                    {/* Column headings */}
                    {[
                      { x: 110, label: "REPOSITORIES" },
                      { x: 310, label: "FRAMEWORKS" },
                      { x: 520, label: "PATTERNS" },
                      { x: 740, label: "OPPORTUNITIES" },
                      { x: 950, label: "DRAFTS" },
                    ].map((col) => (
                      <text
                        key={col.label}
                        x={col.x}
                        y={22}
                        textAnchor="middle"
                        fill="#929CAB"
                        fontSize="9"
                        fontFamily="monospace"
                        letterSpacing="1.5"
                      >
                        {col.label}
                      </text>
                    ))}

                    {/* Edges */}
                    {data.knowledgeGraph.edges.map((edge, idx) => {
                      const from = nodeMap.get(edge.from);
                      const to = nodeMap.get(edge.to);
                      if (!from || !to) return null;
                      const highlight =
                        selectedNodeId === edge.from || selectedNodeId === edge.to;
                      const midX = (from.x + to.x) / 2;
                      return (
                        <path
                          key={idx}
                          d={`M ${from.x + 76} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${to.x - 76} ${to.y}`}
                          fill="none"
                          stroke={highlight ? "#C8A96B" : "#252F3D"}
                          strokeWidth={highlight ? 2 : 1.1}
                          opacity={selectedNodeId && !highlight ? 0.2 : 0.9}
                        />
                      );
                    })}

                    {/* Nodes */}
                    {data.knowledgeGraph.nodes.map((node) => {
                      const palette = NODE_COLORS[node.kind];
                      const active = selectedNodeId === node.id;
                      return (
                        <g
                          key={node.id}
                          onClick={() =>
                            setSelectedNodeId((prev) =>
                              prev === node.id ? null : node.id
                            )
                          }
                          className="cursor-pointer"
                        >
                          <rect
                            x={node.x - 76}
                            y={node.y - 18}
                            width={152}
                            height={36}
                            rx={8}
                            fill={palette.fill}
                            stroke={active ? "#C8A96B" : palette.stroke}
                            strokeWidth={active ? 2 : 1}
                          />
                          <text
                            x={node.x}
                            y={node.y + 4}
                            textAnchor="middle"
                            fill={palette.text}
                            fontSize="10"
                            fontFamily="sans-serif"
                          >
                            {node.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {selectedNode && (
                  <div className="mt-3 rounded-lg border border-cd-gold/30 bg-cd-midnight/70 px-4 py-3 text-xs">
                    <span className="font-mono uppercase text-cd-gold">
                      {selectedNode.kind}:
                    </span>{" "}
                    <span className="text-cd-ivory">{selectedNode.detail || selectedNode.label}</span>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Operational Risk & What-If Scenarios */}
          <section>
            <h2 className="mb-3 font-heading text-2xl text-cd-ivory">
              Operational Risk & What-If Scenarios
            </h2>
            <p className="mb-4 text-xs text-cd-muted">
              Grounded in active server flags and analyzed repository signals
              (never fabricated benchmarks).
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              {data.scenarios.map((sc) => (
                <div key={sc.id} className="cd-card p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-heading text-lg text-cd-ivory">
                      {sc.title}
                    </h3>
                    <span
                      className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${statusBadge(
                        sc.status
                      )}`}
                    >
                      {sc.status}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-cd-silver">
                    <span className="text-cd-muted">Condition:</span> {sc.startingCondition}
                  </p>
                  <p className="mt-1.5 text-xs text-cd-silver">
                    <span className="text-cd-muted">Risk:</span> {sc.possibleFailure}
                  </p>
                  <p className="mt-1.5 text-xs text-cd-platinum">
                    <span className="text-cd-gold">Mitigation:</span> {sc.mitigation}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Live System & Architecture Audit */}
          {data.systemAudit && (
            <section className="cd-card p-6">
              <h2 className="font-heading text-2xl text-cd-ivory">
                System & Readiness Audit
              </h2>
              <p className="mt-1 text-xs text-cd-muted">
                Live server status reflecting real environment configuration — no mocked readiness claims.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="rounded-lg border border-cd-border bg-cd-midnight/60 p-3">
                  <p className="font-mono text-[10px] uppercase text-cd-muted">Modules Online</p>
                  <p className="mt-1 font-medium text-cd-ivory">{data.systemAudit.modulesOnline} active views</p>
                </div>
                <div className="rounded-lg border border-cd-border bg-cd-midnight/60 p-3">
                  <p className="font-mono text-[10px] uppercase text-cd-muted">Storage Mode</p>
                  <p className="mt-1 font-medium text-cd-gold">{data.systemAudit.storageMode}</p>
                </div>
                <div className="rounded-lg border border-cd-border bg-cd-midnight/60 p-3">
                  <p className="font-mono text-[10px] uppercase text-cd-muted">External Keys</p>
                  <p className="mt-1 text-cd-silver">
                    GH:{data.systemAudit.githubTokenConfigured ? "ON" : "OFF"} · AI:{data.systemAudit.aiProviderConfigured ? "ON" : "OFF"} · SEO:{data.systemAudit.seoProviderConfigured ? "ON" : "OFF"}
                  </p>
                </div>
                <div className="rounded-lg border border-cd-border bg-cd-midnight/60 p-3">
                  <p className="font-mono text-[10px] uppercase text-cd-muted">Export Formats</p>
                  <p className="mt-1 text-cd-silver">{data.systemAudit.exportFormats.length} verified outputs</p>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
