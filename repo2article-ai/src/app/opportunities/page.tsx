"use client";

import { useEffect, useState, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  computeOverallScore,
  difficultyColor,
  difficultyRank,
  escapeCsvCell,
  evidenceStatusColor,
  evidenceStatusLabel,
  formatDate,
  typeBadgeColor,
} from "@/lib/utils";
import type {
  AnalysisJob,
  ArticleOpportunity,
  ArticleType,
  Difficulty,
} from "@/lib/types";

type SortKey = "rank" | "difficulty" | "type" | "title";

function OpportunitiesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const jobId = searchParams.get("job");

  const [jobs, setJobs] = useState<AnalysisJob[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(jobId);
  const [selectedOpp, setSelectedOpp] = useState<ArticleOpportunity | null>(null);
  const [creatingDraft, setCreatingDraft] = useState(false);
  const [addedToStrategy, setAddedToStrategy] = useState<string | null>(null);
  const [filterDiff, setFilterDiff] = useState<Difficulty | "ALL">("ALL");
  const [filterType, setFilterType] = useState<ArticleType | "ALL">("ALL");
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [sortBy, setSortBy] = useState<SortKey>("rank");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/jobs")
      .then((r) => r.json())
      .then((data) => {
        const completed = (data.jobs || []).filter(
          (j: AnalysisJob) => j.status === "COMPLETED"
        );
        setJobs(completed);
        if (jobId && completed.some((j: AnalysisJob) => j.id === jobId)) {
          setSelectedJobId(jobId);
        } else if (completed.length) {
          setSelectedJobId(completed[0].id);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [jobId]);

  const currentJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId),
    [jobs, selectedJobId]
  );

  const opportunities = useMemo(
    () => currentJob?.opportunities || [],
    [currentJob]
  );

  const hiddenUnverifiedCount = useMemo(
    () =>
      opportunities.filter(
        (o) =>
          o.evidenceStatus === "DOCUMENTED_ONLY" || o.evidenceStatus === "PLANNED"
      ).length,
    [opportunities]
  );

  const filtered = useMemo(() => {
    const list = opportunities.filter((o) => {
      if (
        verifiedOnly &&
        (o.evidenceStatus === "DOCUMENTED_ONLY" || o.evidenceStatus === "PLANNED")
      ) {
        return false;
      }
      if (filterDiff !== "ALL" && o.difficulty !== filterDiff) return false;
      if (filterType !== "ALL" && o.articleType !== filterType) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !o.title.toLowerCase().includes(q) &&
          !o.primaryKeyword.toLowerCase().includes(q) &&
          !(o.secondaryKeywords || []).some((k) => k.toLowerCase().includes(q))
        ) {
          return false;
        }
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "difficulty") {
        return difficultyRank(b.difficulty) - difficultyRank(a.difficulty);
      }
      if (sortBy === "type") return a.articleType.localeCompare(b.articleType);
      if (sortBy === "title") return a.title.localeCompare(b.title);
      return computeOverallScore(b.scores) - computeOverallScore(a.scores);
    });
  }, [opportunities, verifiedOnly, filterDiff, filterType, search, sortBy]);

  const types = useMemo(
    () => Array.from(new Set(opportunities.map((o) => o.articleType))),
    [opportunities]
  );

  function copyText(tag: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(tag);
    setTimeout(() => setCopiedId(null), 1500);
  }

  function exportCSV() {
    const rows = [
      ["Title", "Primary Keyword", "Type", "Difficulty", "Evidence Status", "Search Intent"],
      ...filtered.map((o) => [
        o.title,
        o.primaryKeyword,
        o.articleType,
        o.difficulty,
        o.evidenceStatus,
        o.searchIntent,
      ]),
    ];
    const csv = rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "repo2article-opportunities.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportJSON() {
    const payload = {
      repository: currentJob?.repositoryMeta?.fullName || currentJob?.repositoryUrl,
      commitSha: currentJob?.commitSha,
      exportedAt: new Date().toISOString(),
      opportunities: filtered,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "repo2article-opportunities.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function buildMarkdownBrief(o: ArticleOpportunity): string {
    const evidenceLines = (o.evidence || []).map(
      (e) => `- \`${e.filePath}\`${e.symbolName ? ` (${e.symbolName})` : ""}: ${e.explanation}`
    );
    const outlineLines = (o.suggestedOutline || []).map((s, i) => `${i + 1}. ${s}`);
    return [
      `# ${o.title}`,
      ``,
      `- **Primary Keyword:** ${o.primaryKeyword}`,
      `- **Secondary Keywords:** ${(o.secondaryKeywords || []).join(", ")}`,
      `- **Type:** ${o.articleType}`,
      `- **Difficulty:** ${o.difficulty}`,
      `- **Evidence Status:** ${o.evidenceStatus}`,
      ``,
      `## Technical Summary`,
      o.technicalSummary,
      ``,
      `## Supporting Evidence`,
      ...evidenceLines,
      ``,
      `## Suggested Outline`,
      ...outlineLines,
    ].join("\n");
  }

  const scoreRows = selectedOpp?.scores
    ? [
        { label: "Technical Value", value: selectedOpp.scores.technicalValue },
        { label: "Implementation Evidence", value: selectedOpp.scores.implementationEvidence },
        { label: "SEO Opportunity", value: selectedOpp.scores.seoOpportunity },
        { label: "Originality", value: selectedOpp.scores.originality },
        { label: "Portfolio Value", value: selectedOpp.scores.portfolioValue },
      ]
    : [];

  return (
    <div>
      <header className="mb-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          04 · Article Opportunities
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory md:text-5xl">
          Discoveries
        </h1>
        <p className="mt-3 max-w-2xl text-cd-muted">
          Evidence-backed technical article topics derived from analyzed source
          code. Select any row to inspect supporting files, symbols, outline,
          and internal AI assessment.
        </p>
      </header>

      {/* Repository selector + summary */}
      {currentJob && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-cd border border-cd-border bg-cd-midnight/60 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="repo-select"
              className="font-mono text-[10px] uppercase text-cd-muted"
            >
              Repository
            </label>
            <select
              id="repo-select"
              value={selectedJobId || ""}
              onChange={(e) => {
                setSelectedJobId(e.target.value);
                setSelectedOpp(null);
              }}
              className="rounded-lg border border-cd-border bg-cd-surface px-3 py-1.5 text-sm text-cd-ivory"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.repositoryMeta?.fullName || j.repositoryUrl} (
                  {j.opportunities.length})
                  {j.mode === "demo" ? " [Demo]" : ""}
                </option>
              ))}
            </select>
            <span className="font-mono text-[11px] text-cd-muted">
              {currentJob.commitSha ? `commit ${currentJob.commitSha.slice(0, 7)}` : ""}
              {currentJob.isCached ? " · cached" : ""}
              {currentJob.startedAt ? ` · ${formatDate(currentJob.startedAt)}` : ""}
            </span>
          </div>

          {currentJob.intelligenceSummary && (
            <div className="flex flex-wrap gap-4 text-xs text-cd-platinum">
              <span>{currentJob.intelligenceSummary.totalFilesScanned} files scanned</span>
              <span>{currentJob.intelligenceSummary.symbolsExtracted.length} symbols</span>
              {currentJob.intelligenceSummary.endpointsDetected.length > 0 && (
                <span>{currentJob.intelligenceSummary.endpointsDetected.length} routes</span>
              )}
              {currentJob.intelligenceSummary.secretsRedacted > 0 && (
                <span className="text-emerald-400">
                  {currentJob.intelligenceSummary.secretsRedacted} secret(s) redacted
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Search, Filters, Sort, Export */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <input
          type="search"
          placeholder="Search topics or keywords…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-60 rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory placeholder:text-cd-muted/50 focus:border-cd-blue focus:outline-none"
        />
        <select
          value={filterDiff}
          onChange={(e) => setFilterDiff(e.target.value as Difficulty | "ALL")}
          className="rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory"
        >
          <option value="ALL">All Difficulties</option>
          <option value="BEGINNER">Beginner</option>
          <option value="INTERMEDIATE">Intermediate</option>
          <option value="ADVANCED">Advanced</option>
          <option value="EXPERT">Expert</option>
        </select>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as ArticleType | "ALL")}
          className="rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory"
        >
          <option value="ALL">All Types</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortKey)}
          className="rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory"
        >
          <option value="rank">Sort: AI Rank</option>
          <option value="difficulty">Sort: Difficulty</option>
          <option value="type">Sort: Article Type</option>
          <option value="title">Sort: Title (A–Z)</option>
        </select>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-cd-muted">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="rounded border-cd-border bg-cd-surface"
          />
          Verified only
          {hiddenUnverifiedCount > 0 && verifiedOnly && (
            <span className="text-cd-gold">({hiddenUnverifiedCount} docs/planned hidden)</span>
          )}
        </label>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={exportCSV}
            disabled={!filtered.length}
            className="cd-btn-outline px-3 py-2 text-xs disabled:opacity-40"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={exportJSON}
            disabled={!filtered.length}
            className="cd-btn-outline px-3 py-2 text-xs disabled:opacity-40"
          >
            Export JSON
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-cd-muted">Loading opportunities…</p>
      ) : !currentJob ? (
        <div className="cd-card p-10 text-center">
          <p className="text-cd-muted">
            No completed analyses yet. Analyze a repository first.
          </p>
          <Link
            href="/analyze"
            className="mt-4 inline-block text-sm text-cd-gold hover:underline"
          >
            Go to Repository Analyzer →
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          {/* EXACT 3-column primary table per blueprint Section 7 */}
          <div className="cd-card overflow-x-auto lg:col-span-3">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-cd-border text-cd-muted">
                  <th className="px-4 py-3 font-medium">
                    Article Topic / Target Keyword
                  </th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Difficulty</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => setSelectedOpp(o)}
                    className={`cursor-pointer border-b border-cd-border/40 transition-colors last:border-0 hover:bg-cd-midnight/50 ${
                      selectedOpp?.id === o.id ? "bg-cd-midnight/70" : ""
                    }`}
                  >
                    <td className="px-4 py-3.5">
                      <p className="text-cd-ivory">{o.title}</p>
                      <p className="mt-0.5 font-mono text-xs text-cd-muted">
                        {o.primaryKeyword}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-xs ${typeBadgeColor(
                          o.articleType
                        )}`}
                      >
                        {o.articleType}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-xs font-medium ${difficultyColor(
                          o.difficulty
                        )}`}
                      >
                        {o.difficulty}
                      </span>
                    </td>
                  </tr>
                ))}
                {!filtered.length && (
                  <tr>
                    <td colSpan={3} className="px-4 py-10 text-center text-cd-muted">
                      No opportunities match the current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Rich Article Detail Panel (blueprint Section 10) */}
          <div className="lg:col-span-2">
            {selectedOpp ? (
              <div className="cd-card sticky top-6 max-h-[85vh] overflow-y-auto p-5">
                <h2 className="font-heading text-xl text-cd-ivory">
                  {selectedOpp.title}
                </h2>
                <p className="mt-1 font-mono text-xs text-cd-gold">
                  {selectedOpp.primaryKeyword}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 text-xs font-medium ${difficultyColor(
                      selectedOpp.difficulty
                    )}`}
                  >
                    {selectedOpp.difficulty}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${typeBadgeColor(
                      selectedOpp.articleType
                    )}`}
                  >
                    {selectedOpp.articleType}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${evidenceStatusColor(
                      selectedOpp.evidenceStatus
                    )}`}
                  >
                    {evidenceStatusLabel(selectedOpp.evidenceStatus)}
                  </span>
                </div>

                {/* Copy & Future-ready actions */}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => copyText("title", selectedOpp.title)}
                    className="cd-btn-outline px-3 py-1.5 text-xs"
                  >
                    {copiedId === "title" ? "Copied Title" : "Copy Title"}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText("kw", selectedOpp.primaryKeyword)}
                    className="cd-btn-outline px-3 py-1.5 text-xs"
                  >
                    {copiedId === "kw" ? "Copied Keyword" : "Copy Keyword"}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText("brief", buildMarkdownBrief(selectedOpp))}
                    className="cd-btn-outline px-3 py-1.5 text-xs"
                  >
                    {copiedId === "brief" ? "Copied Brief" : "Copy Brief"}
                  </button>
                </div>

                <div className="mt-4 border-t border-cd-border pt-4">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                    Technical Summary
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-cd-silver">
                    {selectedOpp.technicalSummary}
                  </p>
                  <p className="mt-2 text-xs text-cd-muted">
                    <span className="text-cd-silver">Search Intent:</span>{" "}
                    {selectedOpp.searchIntent}
                  </p>
                </div>

                {selectedOpp.secondaryKeywords?.length > 0 && (
                  <div className="mt-4 border-t border-cd-border pt-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                      Secondary Keywords (Qualitative)
                    </p>
                    <p className="mt-1.5 text-xs text-cd-platinum">
                      {selectedOpp.secondaryKeywords.join(" · ")}
                    </p>
                  </div>
                )}

                {selectedOpp.evidence?.length > 0 && (
                  <div className="mt-4 border-t border-cd-border pt-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                      Repository Evidence
                    </p>
                    <ul className="mt-2 space-y-2">
                      {selectedOpp.evidence.map((e, i) => (
                        <li key={i} className="rounded bg-cd-midnight/70 p-2.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {e.url && currentJob.mode !== "demo" ? (
                              <a
                                href={e.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-mono text-cd-gold hover:underline"
                              >
                                {e.filePath}
                                {e.line ? `:${e.line}` : ""}
                              </a>
                            ) : (
                              <span className="font-mono text-cd-gold">
                                {e.filePath}
                                {e.line ? `:${e.line}` : ""}
                              </span>
                            )}
                            <span className="font-mono text-[10px] uppercase text-cd-muted">
                              {e.evidenceType}
                            </span>
                          </div>
                          {e.symbolName && (
                            <p className="mt-0.5 font-mono text-[11px] text-cd-silver">
                              symbol: {e.symbolName}
                            </p>
                          )}
                          <p className="mt-1 text-cd-muted">{e.explanation}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedOpp.suggestedOutline && selectedOpp.suggestedOutline.length > 0 && (
                  <div className="mt-4 border-t border-cd-border pt-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                      Suggested Article Outline
                    </p>
                    <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-cd-silver">
                      {selectedOpp.suggestedOutline.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ol>
                  </div>
                )}

                {selectedOpp.recommendedDiagrams && selectedOpp.recommendedDiagrams.length > 0 && (
                  <div className="mt-4 border-t border-cd-border pt-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                      Recommended Diagrams
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-cd-platinum">
                      {selectedOpp.recommendedDiagrams.map((d, i) => (
                        <li key={i}>• {d}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedOpp.potentialScreenshots && selectedOpp.potentialScreenshots.length > 0 && (
                  <div className="mt-4 border-t border-cd-border pt-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                      Potential Screenshots
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-cd-platinum">
                      {selectedOpp.potentialScreenshots.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedOpp.technicalLimitations && selectedOpp.technicalLimitations.length > 0 && (
                  <div className="mt-4 border-t border-cd-border pt-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                      Technical Limitations
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-cd-muted">
                      {selectedOpp.technicalLimitations.map((lim, i) => (
                        <li key={i}>• {lim}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {scoreRows.length > 0 && (
                  <div className="mt-4 border-t border-cd-border pt-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                      Internal AI Assessment (Qualitative Ranking)
                    </p>
                    <div className="mt-2.5 space-y-2">
                      {scoreRows.map((row) => (
                        <div key={row.label}>
                          <div className="mb-1 flex justify-between text-[11px]">
                            <span className="text-cd-silver">{row.label}</span>
                            <span className="font-mono text-cd-muted">
                              {Math.round(row.value * 100)}
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-cd-midnight">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-cd-blue to-cd-gold"
                              style={{ width: `${Math.round(row.value * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Studio & Strategy live actions */}
                <div className="mt-5 space-y-2 border-t border-cd-border pt-4">
                  <button
                    type="button"
                    disabled={creatingDraft || !currentJob}
                    onClick={async () => {
                      if (!currentJob || !selectedOpp) return;
                      setCreatingDraft(true);
                      try {
                        const res = await fetch("/api/articles", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            jobId: currentJob.id,
                            opportunityId: selectedOpp.id,
                          }),
                        });
                        const data = await res.json();
                        if (res.ok && data.draft?.id) {
                          router.push(`/studio?draft=${encodeURIComponent(data.draft.id)}`);
                          return;
                        }
                      } catch {
                        /* ignore */
                      }
                      setCreatingDraft(false);
                    }}
                    className="cd-btn-primary w-full px-4 py-2.5 text-xs font-medium disabled:opacity-50"
                  >
                    {creatingDraft
                      ? "Generating Draft…"
                      : "Generate Technical Article →"}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!currentJob || !selectedOpp) return;
                      const res = await fetch("/api/strategy", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          title: selectedOpp.title,
                          primaryKeyword: selectedOpp.primaryKeyword,
                          articleType: selectedOpp.articleType,
                          difficulty: selectedOpp.difficulty,
                          repositoryName:
                            currentJob.repositoryMeta?.fullName ||
                            currentJob.repositoryUrl,
                          jobId: currentJob.id,
                          opportunityId: selectedOpp.id,
                          stage: "planned",
                          priority:
                            selectedOpp.difficulty === "EXPERT" ||
                            selectedOpp.difficulty === "ADVANCED"
                              ? "high"
                              : "medium",
                          notes: selectedOpp.technicalSummary.slice(0, 200),
                        }),
                      });
                      if (res.ok) {
                        setAddedToStrategy(selectedOpp.id);
                        setTimeout(() => setAddedToStrategy(null), 2000);
                      }
                    }}
                    className="cd-btn-outline w-full px-4 py-2 text-xs"
                  >
                    {addedToStrategy === selectedOpp.id
                      ? "Added to Content Strategy"
                      : "+ Add to Content Strategy"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="cd-card p-8 text-center text-sm text-cd-muted">
                Select an opportunity row to inspect source-code evidence,
                symbols, outline, diagrams, and technical limitations.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function OpportunitiesPage() {
  return (
    <Suspense fallback={<p className="text-cd-muted">Loading…</p>}>
      <OpportunitiesContent />
    </Suspense>
  );
}
