"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import type { ContentGapItem, RepositoryIntelligenceSummary } from "@/lib/types";

interface RepoProfile {
  jobId: string;
  fullName: string;
  name: string;
  url: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  commitSha: string | null;
  analyzedAt: string;
  mode: "live" | "demo";
  isCached: boolean;
  totalOpportunities: number;
  verifiedOpportunities: number;
  draftCount: number;
  intelligenceSummary: RepositoryIntelligenceSummary | null;
  gaps: ContentGapItem[];
}

export default function RepositoriesPage() {
  const [repos, setRepos] = useState<RepoProfile[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [addedGapId, setAddedGapId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/repositories")
      .then((r) => r.json())
      .then((data) => {
        const list: RepoProfile[] = data.repositories || [];
        setRepos(list);
        if (list.length > 0) setSelectedJobId(list[0].jobId);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  async function addGapToStrategy(repo: RepoProfile, gap: ContentGapItem) {
    const res = await fetch("/api/strategy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: gap.suggestedAngle,
        primaryKeyword: gap.label.toLowerCase(),
        articleType: gap.category === "docs_only" ? "Comparative Technical Analysis" : "Implementation Guide",
        difficulty: "INTERMEDIATE",
        repositoryName: repo.fullName,
        jobId: repo.jobId,
        stage: "backlog",
        priority: gap.category === "pattern" || gap.category === "endpoint" ? "high" : "medium",
        notes: gap.reason,
      }),
    });
    if (res.ok) {
      setAddedGapId(gap.id);
      setTimeout(() => setAddedGapId(null), 2000);
    }
  }

  const active = repos.find((r) => r.jobId === selectedJobId) || null;

  return (
    <div>
      <header className="mb-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          03 · Repository Intelligence Center
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory md:text-5xl">
          Repository Intelligence
        </h1>
        <p className="mt-3 max-w-2xl text-cd-muted">
          Inspect verified technology stacks, architectural patterns, extracted
          code symbols, detected API routes, and uncovered content gaps for
          every analyzed repository.
        </p>
      </header>

      {loading ? (
        <p className="text-cd-muted">Loading repository profiles…</p>
      ) : !repos.length ? (
        <div className="cd-card p-10 text-center">
          <p className="text-cd-muted">
            No analyzed repositories yet. Run your first analysis to populate
            intelligence profiles and content gaps.
          </p>
          <Link
            href="/analyze"
            className="mt-4 inline-block text-sm text-cd-gold hover:underline"
          >
            Go to Repository Analyzer →
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Repo selector rail */}
          <aside className="space-y-3 lg:col-span-4">
            {repos.map((repo) => {
              const selected = repo.jobId === selectedJobId;
              return (
                <button
                  key={repo.jobId}
                  type="button"
                  onClick={() => setSelectedJobId(repo.jobId)}
                  className={`w-full rounded-cd border p-4 text-left transition-colors ${
                    selected
                      ? "border-cd-gold/50 bg-cd-surface"
                      : "border-cd-border bg-cd-midnight/60 hover:bg-cd-surface/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-heading text-lg text-cd-ivory">{repo.fullName}</p>
                    <span className="font-mono text-[10px] uppercase text-cd-muted">
                      {repo.mode}
                    </span>
                  </div>
                  {repo.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-cd-muted">
                      {repo.description}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] text-cd-platinum">
                    <span>{repo.verifiedOpportunities} verified opps</span>
                    <span>{repo.draftCount} drafts</span>
                    <span className="text-cd-gold">{repo.gaps.length} gaps</span>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Active repo profile */}
          {active && (
            <section className="space-y-6 lg:col-span-8">
              <div className="cd-card p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="font-heading text-2xl text-cd-ivory">
                      {active.fullName}
                    </h2>
                    <p className="mt-1 font-mono text-xs text-cd-muted">
                      {active.language || "Multi-language"} · commit{" "}
                      {active.commitSha ? active.commitSha.slice(0, 7) : "—"} ·{" "}
                      {formatDate(active.analyzedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/opportunities?job=${encodeURIComponent(active.jobId)}`}
                      className="cd-btn-outline px-3 py-1.5 text-xs"
                    >
                      Opportunities
                    </Link>
                    <Link
                      href={`/studio?job=${encodeURIComponent(active.jobId)}`}
                      className="cd-btn-primary px-3 py-1.5 text-xs font-medium"
                    >
                      Open Studio
                    </Link>
                  </div>
                </div>

                {active.intelligenceSummary && (
                  <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-lg bg-cd-midnight/70 p-3">
                      <p className="font-mono text-[10px] uppercase text-cd-muted">
                        Files Scanned
                      </p>
                      <p className="mt-1 font-heading text-2xl text-cd-ivory">
                        {active.intelligenceSummary.totalFilesScanned}
                      </p>
                    </div>
                    <div className="rounded-lg bg-cd-midnight/70 p-3">
                      <p className="font-mono text-[10px] uppercase text-cd-muted">
                        Symbols Extracted
                      </p>
                      <p className="mt-1 font-heading text-2xl text-cd-gold">
                        {active.intelligenceSummary.symbolsExtracted.length}
                      </p>
                    </div>
                    <div className="rounded-lg bg-cd-midnight/70 p-3">
                      <p className="font-mono text-[10px] uppercase text-cd-muted">
                        API Endpoints
                      </p>
                      <p className="mt-1 font-heading text-2xl text-cd-silver">
                        {active.intelligenceSummary.endpointsDetected.length}
                      </p>
                    </div>
                    <div className="rounded-lg bg-cd-midnight/70 p-3">
                      <p className="font-mono text-[10px] uppercase text-cd-muted">
                        Secrets Redacted
                      </p>
                      <p className="mt-1 font-heading text-2xl text-emerald-400">
                        {active.intelligenceSummary.secretsRedacted}
                      </p>
                    </div>
                  </div>
                )}

                {active.intelligenceSummary && (
                  <div className="mt-6 grid gap-5 md:grid-cols-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                        Verified Frameworks & Stack
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-cd-silver">
                        {active.intelligenceSummary.frameworks.length
                          ? active.intelligenceSummary.frameworks.join(" · ")
                          : "No major frameworks detected in manifests."}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                        Architecture Patterns
                      </p>
                      <ul className="mt-2 space-y-1 text-xs text-cd-platinum">
                        {active.intelligenceSummary.architecturePatterns.length ? (
                          active.intelligenceSummary.architecturePatterns.map((p) => (
                            <li key={p}>• {p}</li>
                          ))
                        ) : (
                          <li className="text-cd-muted">No patterns verified yet.</li>
                        )}
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              {/* Endpoints & Symbols preview */}
              {active.intelligenceSummary &&
                (active.intelligenceSummary.endpointsDetected.length > 0 ||
                  active.intelligenceSummary.symbolsExtracted.length > 0) && (
                  <div className="grid gap-5 md:grid-cols-2">
                    <div className="cd-card p-5">
                      <h3 className="font-heading text-lg text-cd-ivory">
                        Detected Endpoints
                      </h3>
                      <ul className="mt-3 space-y-1.5 font-mono text-xs text-cd-silver">
                        {active.intelligenceSummary.endpointsDetected.length ? (
                          active.intelligenceSummary.endpointsDetected.slice(0, 8).map((ep, i) => (
                            <li key={i} className="flex justify-between gap-2">
                              <span className="truncate">
                                <span className="text-cd-gold">{ep.method}</span>{" "}
                                {ep.path}
                              </span>
                              <span className="shrink-0 text-[10px] text-cd-muted">
                                {ep.filePath.split("/").pop()}
                              </span>
                            </li>
                          ))
                        ) : (
                          <li className="text-cd-muted">No API routes detected.</li>
                        )}
                      </ul>
                    </div>

                    <div className="cd-card p-5">
                      <h3 className="font-heading text-lg text-cd-ivory">
                        Extracted Symbols
                      </h3>
                      <ul className="mt-3 space-y-1.5 font-mono text-xs text-cd-silver">
                        {active.intelligenceSummary.symbolsExtracted.slice(0, 8).map((sym, i) => (
                          <li key={i} className="flex justify-between gap-2">
                            <span className="truncate">
                              <span className="text-cd-platinum">{sym.kind}</span>{" "}
                              {sym.name}
                            </span>
                            <span className="shrink-0 text-[10px] text-cd-muted">
                              {sym.filePath.split("/").pop()}
                              {sym.line ? `:${sym.line}` : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

              {/* Content Gap Analyzer */}
              <div className="cd-card p-6">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-heading text-2xl text-cd-ivory">
                      Content Gap Analyzer
                    </h3>
                    <p className="mt-1 text-xs text-cd-muted">
                      Verified repository signals and unverified README mentions
                      not yet covered by your opportunities or drafts.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-cd-gold">
                    {active.gaps.length} gap(s)
                  </span>
                </div>

                {!active.gaps.length ? (
                  <p className="mt-4 text-xs text-emerald-400">
                    All major detected features are already represented in your
                    current opportunities.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {active.gaps.map((gap) => (
                      <div
                        key={gap.id}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-cd-border/70 bg-cd-midnight/50 p-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] uppercase text-cd-gold">
                              {gap.category.replace("_", " ")}
                            </span>
                            <span className="text-sm font-medium text-cd-ivory">
                              {gap.label}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-cd-muted">{gap.reason}</p>
                          <p className="mt-1 text-[11px] text-cd-platinum">
                            Suggested: {gap.suggestedAngle}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => addGapToStrategy(active, gap)}
                          className="cd-btn-outline shrink-0 px-3 py-1.5 text-xs"
                        >
                          {addedGapId === gap.id
                            ? "Added to Strategy"
                            : "+ Add to Strategy"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
