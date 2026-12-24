"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { difficultyColor, escapeCsvCell } from "@/lib/utils";
import type { AnalysisJob, ArticleOpportunity, SearchIntentCategory } from "@/lib/types";

interface KeywordEntry {
  id: string;
  repoName: string;
  jobId: string;
  title: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  intentCategory: SearchIntentCategory;
  searchIntent: string;
  competitionNote: string;
  difficulty: ArticleOpportunity["difficulty"];
  metricSource: "estimated" | "verified";
  evidenceStatus: ArticleOpportunity["evidenceStatus"];
}

export default function SeoIntelligencePage() {
  const [jobs, setJobs] = useState<AnalysisJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRepo, setSelectedRepo] = useState("ALL");
  const [intentFilter, setIntentFilter] = useState<SearchIntentCategory | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [providerInfo, setProviderInfo] = useState<{ configured: boolean; providerName: string; note: string } | null>(null);
  const [enriching, setEnriching] = useState(false);
  const [enriched, setEnriched] = useState<Record<string, { searchVolume: number | null; keywordDifficulty: number | null; metricSource: "verified" | "estimated"; note: string }>>({});
  const [enrichMessage, setEnrichMessage] = useState("");

  useEffect(() => {
    fetch("/api/jobs")
      .then((r) => r.json())
      .then((data) => {
        const completed = (data.jobs || []).filter(
          (j: AnalysisJob) => j.status === "COMPLETED"
        );
        setJobs(completed);
        setLoading(false);
      })
      .catch(() => setLoading(false));

    fetch("/api/seo")
      .then((r) => r.json())
      .then((d) => {
        if (d.provider) setProviderInfo(d.provider);
      })
      .catch(() => {});
  }, []);

  const entries = useMemo<KeywordEntry[]>(() => {
    const out: KeywordEntry[] = [];
    const seen = new Set<string>();

    for (const job of jobs) {
      const repoName = job.repositoryMeta?.fullName || job.repositoryUrl;
      for (const opp of job.opportunities) {
        const key = `${repoName}::${opp.primaryKeyword}`.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        out.push({
          id: opp.id,
          repoName,
          jobId: job.id,
          title: opp.title,
          primaryKeyword: opp.primaryKeyword,
          secondaryKeywords: opp.secondaryKeywords || [],
          intentCategory: opp.seoResearch?.intentCategory || "Informational",
          searchIntent: opp.seoResearch?.searchIntent || opp.searchIntent,
          competitionNote:
            opp.seoResearch?.competitionNote ||
            "Qualitative opportunity estimate derived from repository implementation signals.",
          difficulty: opp.difficulty,
          metricSource: opp.seoResearch?.metricSource || "estimated",
          evidenceStatus: opp.evidenceStatus,
        });
      }
    }
    return out;
  }, [jobs]);

  const repoOptions = useMemo(
    () => Array.from(new Set(entries.map((e) => e.repoName))),
    [entries]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (selectedRepo !== "ALL" && e.repoName !== selectedRepo) return false;
      if (intentFilter !== "ALL" && e.intentCategory !== intentFilter) return false;
      if (q) {
        const hay = `${e.primaryKeyword} ${e.secondaryKeywords.join(" ")} ${e.title}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, selectedRepo, intentFilter, search]);

  const intentCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of filtered) {
      map[e.intentCategory] = (map[e.intentCategory] || 0) + 1;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [filtered]);

  function copyText(id: string, value: string) {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  async function runLiveEnrichment() {
    if (!filtered.length) return;
    setEnriching(true);
    setEnrichMessage("");
    try {
      const res = await fetch("/api/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keywords: filtered.slice(0, 25).map((e) => e.primaryKeyword),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Enrichment failed");
      if (data.providerStatus) setProviderInfo(data.providerStatus);
      const nextMap: typeof enriched = {};
      let verifiedCount = 0;
      for (const item of data.results || []) {
        nextMap[String(item.keyword).toLowerCase()] = {
          searchVolume: item.searchVolume,
          keywordDifficulty: item.keywordDifficulty,
          metricSource: item.metricSource,
          note: item.note,
        };
        if (item.metricSource === "verified") verifiedCount++;
      }
      setEnriched(nextMap);
      setEnrichMessage(
        verifiedCount > 0
          ? `Verified metrics returned for ${verifiedCount} keyword(s).`
          : data.providerStatus?.note || "Using qualitative estimates (no external SEO metrics configured)."
      );
    } catch (err) {
      setEnrichMessage(err instanceof Error ? err.message : "Failed to query SEO provider.");
    } finally {
      setEnriching(false);
    }
  }

  function exportCsv() {
    const header = [
      "Primary Keyword",
      "Secondary Keywords",
      "Search Intent Category",
      "Search Intent",
      "Metric Source",
      "Repository",
      "Article Title",
      "Difficulty",
      "Qualitative Competition Note",
    ];
    const rows = [
      header,
      ...filtered.map((e) => [
        e.primaryKeyword,
        e.secondaryKeywords.join("; "),
        e.intentCategory,
        e.searchIntent,
        e.metricSource === "verified" ? "Verified" : "Qualitative Estimate",
        e.repoName,
        e.title,
        e.difficulty,
        e.competitionNote,
      ]),
    ];
    const csv = rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "repo2article-seo-keywords.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <header className="mb-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          06 · SEO Intelligence
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory md:text-5xl">
          Keyword Strategy
        </h1>
        <p className="mt-3 max-w-2xl text-cd-muted">
          Target keywords, secondary clusters, and search intent mapped directly
          to verified code implementations. Search volumes and keyword difficulty
          scores are intentionally omitted until a live keyword data provider is
          connected — never fabricated.
        </p>
      </header>

      {/* Transparency Banner */}
      <div className="mb-6 rounded-cd border border-cd-border bg-cd-midnight/70 px-4 py-3 text-xs text-cd-silver">
        <span className="font-mono uppercase tracking-wider text-cd-gold">
          Metric Source ({providerInfo?.providerName || "Qualitative Estimator"}):{" "}
        </span>
        {providerInfo?.configured
          ? "Live external SEO provider configured server-side. Verified numbers appear when returned."
          : "Qualitative Estimates only. Configure SEO_API_KEY and SEO_API_ENDPOINT server-side to populate numeric search volume and KD — never fabricated."}
        {enrichMessage && (
          <p className="mt-1 font-mono text-[11px] text-cd-gold">{enrichMessage}</p>
        )}
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <input
          type="search"
          placeholder="Search keywords or topics…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64 rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory placeholder:text-cd-muted/50 focus:border-cd-blue focus:outline-none"
        />
        <select
          value={selectedRepo}
          onChange={(e) => setSelectedRepo(e.target.value)}
          className="rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory"
        >
          <option value="ALL">All Repositories</option>
          {repoOptions.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <select
          value={intentFilter}
          onChange={(e) =>
            setIntentFilter(e.target.value as SearchIntentCategory | "ALL")
          }
          className="rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory"
        >
          <option value="ALL">All Search Intents</option>
          <option value="Architectural">Architectural</option>
          <option value="Tutorial">Tutorial</option>
          <option value="Informational">Informational</option>
          <option value="Comparison">Comparison</option>
          <option value="Troubleshooting">Troubleshooting</option>
        </select>
        <button
          type="button"
          onClick={runLiveEnrichment}
          disabled={!filtered.length || enriching}
          className="cd-btn-primary px-4 py-2 text-sm font-medium disabled:opacity-40"
        >
          {enriching ? "Checking Provider…" : "Enrich Metrics"}
        </button>
        <button
          type="button"
          onClick={exportCsv}
          disabled={!filtered.length}
          className="cd-btn-outline px-4 py-2 text-sm disabled:opacity-40"
        >
          Export Keywords CSV
        </button>
      </div>

      {loading ? (
        <p className="text-cd-muted">Loading keyword clusters…</p>
      ) : !entries.length ? (
        <div className="cd-card p-10 text-center">
          <p className="text-cd-muted">
            No SEO keyword research yet. Analyze a repository first.
          </p>
          <Link
            href="/analyze"
            className="mt-4 inline-block text-sm text-cd-gold hover:underline"
          >
            Go to Repository Analyzer →
          </Link>
        </div>
      ) : (
        <>
          {/* Intent summary cards */}
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="cd-card p-5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                Primary Keywords
              </p>
              <p className="mt-2 font-heading text-3xl text-cd-ivory">
                {filtered.length}
              </p>
            </div>
            <div className="cd-card p-5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                Secondary Terms
              </p>
              <p className="mt-2 font-heading text-3xl text-cd-gold">
                {filtered.reduce((sum, e) => sum + e.secondaryKeywords.length, 0)}
              </p>
            </div>
            {intentCounts.slice(0, 2).map(([intent, count]) => (
              <div key={intent} className="cd-card p-5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                  {intent} Intent
                </p>
                <p className="mt-2 font-heading text-3xl text-cd-silver">
                  {count}
                </p>
              </div>
            ))}
          </div>

          {/* Keyword clusters */}
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((entry) => (
              <article key={entry.id} className="cd-card p-5 flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-cd-gold">
                      {entry.primaryKeyword}
                    </p>
                    <h2 className="mt-1 font-heading text-xl text-cd-ivory">
                      {entry.title}
                    </h2>
                  </div>
                  <span
                    className={`shrink-0 rounded border px-2 py-0.5 text-[11px] font-medium ${difficultyColor(
                      entry.difficulty
                    )}`}
                  >
                    {entry.difficulty}
                  </span>
                </div>

                <p className="mt-2 text-xs text-cd-muted">
                  <span className="text-cd-silver">{entry.intentCategory}</span> ·{" "}
                  {entry.searchIntent}
                </p>

                <p className="mt-3 text-xs leading-relaxed text-cd-platinum">
                  {entry.competitionNote}
                </p>

                {entry.secondaryKeywords.length > 0 && (
                  <div className="mt-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                      Secondary Cluster
                    </p>
                    <p className="mt-1 text-xs text-cd-silver">
                      {entry.secondaryKeywords.join(" · ")}
                    </p>
                  </div>
                )}

                {(() => {
                  const m = enriched[entry.primaryKeyword.toLowerCase()];
                  const isVerified = m?.metricSource === "verified" || entry.metricSource === "verified";
                  return (
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-cd-border/60 pt-4 text-xs">
                      <span className="font-mono text-[10px] uppercase text-cd-muted">
                        {isVerified
                          ? `Verified${m?.searchVolume != null ? ` · Vol ${m.searchVolume}` : ""}${m?.keywordDifficulty != null ? ` · KD ${m.keywordDifficulty}` : ""}`
                          : "Qualitative Estimate"}{" "}
                        ·{" "}
                        <Link
                          href={`/opportunities?job=${entry.jobId}`}
                          className="text-cd-silver hover:text-cd-gold hover:underline"
                        >
                          {entry.repoName}
                        </Link>
                      </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        entry.id,
                        [entry.primaryKeyword, ...entry.secondaryKeywords].join(", ")
                      )
                    }
                    className="cd-btn-outline px-2.5 py-1 text-[11px]"
                  >
                    {copiedKey === entry.id ? "Copied" : "Copy Cluster"}
                  </button>
                </div>
                  );
                })()}
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
