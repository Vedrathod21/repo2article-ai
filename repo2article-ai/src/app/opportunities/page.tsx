"use client";

import { useEffect, useState, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { difficultyColor, typeBadgeColor, formatDate } from "@/lib/utils";
import type { AnalysisJob, ArticleOpportunity, Difficulty, ArticleType } from "@/lib/types";

function OpportunitiesContent() {
  const searchParams = useSearchParams();
  const jobId = searchParams.get("job");

  const [jobs, setJobs] = useState<AnalysisJob[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(jobId);
  const [selectedOpp, setSelectedOpp] = useState<ArticleOpportunity | null>(null);
  const [filterDiff, setFilterDiff] = useState<Difficulty | "ALL">("ALL");
  const [filterType, setFilterType] = useState<ArticleType | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/jobs")
      .then((r) => r.json())
      .then((data) => {
        const completed = (data.jobs || []).filter(
          (j: AnalysisJob) => j.status === "COMPLETED"
        );
        setJobs(completed);
        if (jobId) setSelectedJobId(jobId);
        else if (completed.length) setSelectedJobId(completed[0].id);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [jobId]);

  const currentJob = jobs.find((j) => j.id === selectedJobId);
  const opportunities = currentJob?.opportunities || [];

  const filtered = useMemo(() => {
    return opportunities.filter((o) => {
      if (filterDiff !== "ALL" && o.difficulty !== filterDiff) return false;
      if (filterType !== "ALL" && o.articleType !== filterType) return false;
      if (search) {
        const q = search.toLowerCase();
        if (
          !o.title.toLowerCase().includes(q) &&
          !o.primaryKeyword.toLowerCase().includes(q)
        )
          return false;
      }
      return true;
    });
  }, [opportunities, filterDiff, filterType, search]);

  function copyText(text: string) {
    navigator.clipboard.writeText(text);
  }

  function exportCSV() {
    const rows = [
      ["Title", "Primary Keyword", "Type", "Difficulty", "Evidence Status"],
      ...filtered.map((o) => [
        o.title,
        o.primaryKeyword,
        o.articleType,
        o.difficulty,
        o.evidenceStatus,
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "repo2article-opportunities.csv";
    a.click();
  }

  const types = Array.from(new Set(opportunities.map((o) => o.articleType)));

  return (
    <div>
      <header className="mb-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          03 · Article Opportunities
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory md:text-5xl">
          Discoveries
        </h1>
        <p className="mt-3 max-w-xl text-cd-muted">
          Evidence-backed technical article topics derived from real repository
          implementations. Primary view: Topic / Keyword · Type · Difficulty.
        </p>
      </header>

      {/* Job selector */}
      {jobs.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <label className="font-mono text-[10px] uppercase text-cd-muted">
            Repository
          </label>
          <select
            value={selectedJobId || ""}
            onChange={(e) => {
              setSelectedJobId(e.target.value);
              setSelectedOpp(null);
            }}
            className="rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.repositoryMeta?.fullName || j.repositoryUrl} (
                {j.opportunities.length})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Filters */}
      <div className="mb-6 flex flex-wrap gap-3">
        <input
          type="search"
          placeholder="Search topics or keywords…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory placeholder:text-cd-muted/50 w-64"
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
        <button
          onClick={exportCSV}
          disabled={!filtered.length}
          className="cd-btn-outline px-4 py-2 text-sm disabled:opacity-40"
        >
          Export CSV
        </button>
      </div>

      {loading ? (
        <p className="text-cd-muted">Loading…</p>
      ) : !currentJob ? (
        <div className="cd-card p-10 text-center">
          <p className="text-cd-muted">
            No completed analyses yet. Analyze a repository first.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Main 3-column table */}
          <div className="cd-card overflow-hidden lg:col-span-3">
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
                      selectedOpp?.id === o.id ? "bg-cd-midnight/60" : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      <p className="text-cd-ivory">{o.title}</p>
                      <p className="mt-0.5 font-mono text-xs text-cd-muted">
                        {o.primaryKeyword}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-xs ${typeBadgeColor(
                          o.articleType
                        )}`}
                      >
                        {o.articleType}
                      </span>
                    </td>
                    <td className="px-4 py-3">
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
                    <td colSpan={3} className="px-4 py-8 text-center text-cd-muted">
                      No opportunities match the current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Detail panel */}
          <div className="lg:col-span-2">
            {selectedOpp ? (
              <div className="cd-card p-5 sticky top-8">
                <h3 className="font-heading text-xl text-cd-ivory">
                  {selectedOpp.title}
                </h3>
                <p className="mt-1 font-mono text-xs text-cd-gold">
                  {selectedOpp.primaryKeyword}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 text-xs ${difficultyColor(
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
                  <span className="rounded bg-cd-midnight px-2 py-0.5 text-xs text-cd-platinum">
                    {selectedOpp.evidenceStatus}
                  </span>
                </div>

                <p className="mt-4 text-sm text-cd-silver leading-relaxed">
                  {selectedOpp.technicalSummary}
                </p>

                {selectedOpp.secondaryKeywords?.length > 0 && (
                  <div className="mt-4">
                    <p className="font-mono text-[10px] uppercase text-cd-muted">
                      Secondary Keywords
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {selectedOpp.secondaryKeywords.map((k) => (
                        <span
                          key={k}
                          className="rounded bg-cd-midnight px-2 py-0.5 text-xs text-cd-platinum"
                        >
                          {k}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedOpp.evidence?.length > 0 && (
                  <div className="mt-4">
                    <p className="font-mono text-[10px] uppercase text-cd-muted">
                      Supporting Evidence
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {selectedOpp.evidence.slice(0, 6).map((e, i) => (
                        <li key={i} className="text-xs text-cd-silver">
                          <span className="font-mono text-cd-gold">
                            {e.filePath}
                          </span>
                          {e.symbolName && (
                            <span className="text-cd-muted">
                              {" "}
                              · {e.symbolName}
                            </span>
                          )}
                          <p className="text-cd-muted/80">{e.explanation}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-6 flex flex-wrap gap-2">
                  <button
                    onClick={() => copyText(selectedOpp.title)}
                    className="cd-btn-outline px-3 py-1.5 text-xs"
                  >
                    Copy Title
                  </button>
                  <button
                    onClick={() => copyText(selectedOpp.primaryKeyword)}
                    className="cd-btn-outline px-3 py-1.5 text-xs"
                  >
                    Copy Keyword
                  </button>
                </div>

                <p className="mt-4 text-[10px] text-cd-muted">
                  Confidence: {(selectedOpp.confidence * 100).toFixed(0)}% ·
                  Internal AI assessment
                </p>
              </div>
            ) : (
              <div className="cd-card p-8 text-center text-cd-muted text-sm">
                Select an opportunity to view evidence and details.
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
