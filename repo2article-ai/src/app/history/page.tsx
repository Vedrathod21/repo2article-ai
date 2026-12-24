"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDate } from "@/lib/utils";
import type {
  AnalysisJob,
  AnalysisVersionDiff,
  CrossRepoInsight,
} from "@/lib/types";

export default function HistoryPage() {
  const router = useRouter();
  const [jobs, setJobs] = useState<AnalysisJob[]>([]);
  const [insights, setInsights] = useState<CrossRepoInsight[]>([]);
  const [loading, setLoading] = useState(true);
  const [baseId, setBaseId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [diff, setDiff] = useState<AnalysisVersionDiff | null>(null);
  const [diffError, setDiffError] = useState("");
  const [reanalyzingId, setReanalyzingId] = useState<string | null>(null);

  function loadHistory() {
    fetch("/api/jobs")
      .then((r) => r.json())
      .then((data) => {
        const list: AnalysisJob[] = data.jobs || [];
        setJobs(list);
        setInsights(data.crossRepoInsights || []);
        const completed = list.filter((j) => j.status === "COMPLETED");
        if (completed.length >= 2) {
          setBaseId((prev) => prev || completed[1].id);
          setTargetId((prev) => prev || completed[0].id);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }

  useEffect(() => {
    loadHistory();
  }, []);

  async function handleReanalyze(job: AnalysisJob) {
    setReanalyzingId(job.id);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repositoryUrl: job.repositoryUrl,
          mock: job.mode === "demo",
          forceReanalyze: true,
        }),
      });
      if (res.ok) {
        setTimeout(() => {
          loadHistory();
          setReanalyzingId(null);
          router.push(`/analyze?url=${encodeURIComponent(job.repositoryUrl)}`);
        }, 250);
        return;
      }
    } catch {
      /* ignore */
    }
    setReanalyzingId(null);
  }

  async function handleDelete(jobId: string) {
    const res = await fetch(`/api/jobs?id=${encodeURIComponent(jobId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDiff(null);
      loadHistory();
    }
  }

  async function handleCompare() {
    setDiffError("");
    setDiff(null);
    if (!baseId || !targetId || baseId === targetId) {
      setDiffError("Select two different completed analyses to compare.");
      return;
    }
    const res = await fetch(
      `/api/jobs?compareBase=${encodeURIComponent(baseId)}&compareTarget=${encodeURIComponent(targetId)}`
    );
    const data = await res.json();
    if (!res.ok) {
      setDiffError(data.error || "Could not compare analyses.");
      return;
    }
    setDiff(data.diff);
  }

  const completedJobs = jobs.filter((j) => j.status === "COMPLETED");

  return (
    <div>
      <header className="mb-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          08 · Repository History
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory md:text-5xl">
          History & Multi-Repo Intelligence
        </h1>
        <p className="mt-3 max-w-2xl text-cd-muted">
          Review previous repository analyses, force fresh re-scans, compare
          versions, and inspect verified cross-repository patterns and topic
          overlaps.
        </p>
      </header>

      {loading ? (
        <p className="text-cd-muted">Loading analysis history…</p>
      ) : !jobs.length ? (
        <div className="cd-card p-10 text-center">
          <p className="text-cd-muted">No analysis history yet.</p>
          <Link
            href="/analyze"
            className="mt-3 inline-block text-sm text-cd-gold hover:underline"
          >
            Analyze a repository →
          </Link>
        </div>
      ) : (
        <div className="space-y-10">
          {/* History table */}
          <div className="cd-card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-cd-border text-cd-muted">
                  <th className="px-5 py-3 font-medium">Repository</th>
                  <th className="px-5 py-3 font-medium">Opportunities</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Commit</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr
                    key={j.id}
                    className="border-b border-cd-border/50 last:border-0 hover:bg-cd-midnight/40"
                  >
                    <td className="px-5 py-3">
                      <p className="text-cd-ivory">
                        {j.repositoryMeta?.fullName || j.repositoryUrl}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] uppercase text-cd-muted">
                        {j.mode === "demo" ? "Demo Sample" : "Live GitHub"}
                        {j.isCached ? " · Cached" : ""}
                      </p>
                    </td>
                    <td className="px-5 py-3 text-cd-platinum">
                      {j.opportunities.length}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={
                          j.status === "COMPLETED"
                            ? "text-emerald-400"
                            : j.status === "FAILED"
                            ? "text-rose-400"
                            : "text-amber-400"
                        }
                      >
                        {j.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-cd-muted">
                      {j.commitSha?.slice(0, 7) || "—"}
                    </td>
                    <td className="px-5 py-3 text-cd-muted">
                      {formatDate(j.startedAt)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        {j.status === "COMPLETED" && (
                          <Link
                            href={`/opportunities?job=${encodeURIComponent(j.id)}`}
                            className="text-cd-gold hover:underline"
                          >
                            View
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => handleReanalyze(j)}
                          disabled={reanalyzingId === j.id}
                          className="text-cd-silver hover:text-cd-ivory hover:underline disabled:opacity-40"
                        >
                          {reanalyzingId === j.id ? "Queued…" : "Re-analyze"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(j.id)}
                          className="text-rose-400/80 hover:text-rose-300 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Compare Analysis Versions */}
          {completedJobs.length >= 2 && (
            <section className="cd-card p-6">
              <h2 className="font-heading text-2xl text-cd-ivory">
                Compare Analysis Versions
              </h2>
              <p className="mt-1 text-xs text-cd-muted">
                Compare two completed runs to spot added, removed, or overlapping
                article opportunities.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <select
                  value={baseId}
                  onChange={(e) => setBaseId(e.target.value)}
                  className="rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
                >
                  {completedJobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      Base: {j.repositoryMeta?.fullName || j.repositoryUrl} (
                      {j.commitSha?.slice(0, 7) || "run"})
                    </option>
                  ))}
                </select>
                <span className="text-xs text-cd-muted">vs</span>
                <select
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
                >
                  {completedJobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      Compare: {j.repositoryMeta?.fullName || j.repositoryUrl} (
                      {j.commitSha?.slice(0, 7) || "run"})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleCompare}
                  className="cd-btn-outline px-4 py-2 text-xs"
                >
                  Compare
                </button>
              </div>

              {diffError && (
                <p className="mt-3 text-xs text-rose-400">{diffError}</p>
              )}

              {diff && (
                <div className="mt-6 grid gap-4 md:grid-cols-3">
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4">
                    <p className="font-mono text-[10px] uppercase text-emerald-400">
                      Added ({diff.added.length})
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-cd-silver">
                      {diff.added.length ? (
                        diff.added.map((o) => <li key={o.id}>+ {o.title}</li>)
                      ) : (
                        <li className="text-cd-muted">None</li>
                      )}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-4">
                    <p className="font-mono text-[10px] uppercase text-rose-400">
                      Removed ({diff.removed.length})
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-cd-silver">
                      {diff.removed.length ? (
                        diff.removed.map((o) => <li key={o.id}>− {o.title}</li>)
                      ) : (
                        <li className="text-cd-muted">None</li>
                      )}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-cd-border bg-cd-midnight/60 p-4">
                    <p className="font-mono text-[10px] uppercase text-cd-platinum">
                      Retained / Shared ({diff.unchanged.length})
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-cd-muted">
                      {diff.unchanged.length ? (
                        diff.unchanged.map((o) => <li key={o.id}>= {o.title}</li>)
                      ) : (
                        <li>None</li>
                      )}
                    </ul>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Cross-Repository Intelligence */}
          <section>
            <h2 className="mb-3 font-heading text-2xl text-cd-ivory">
              Cross-Repository Intelligence
            </h2>
            {insights.length === 0 ? (
              <div className="cd-card p-6 text-sm text-cd-muted">
                Analyze two or more distinct repositories to detect shared
                architectures, duplicate article topics, and verified
                cross-project engineering insights.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {insights.map((insight) => (
                  <div key={insight.id} className="cd-card p-5">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-cd-gold">
                      {insight.kind.replace(/_/g, " ")}
                    </p>
                    <h3 className="mt-1 font-heading text-xl text-cd-ivory">
                      {insight.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-cd-silver">
                      {insight.description}
                    </p>
                    <p className="mt-3 font-mono text-[11px] text-cd-muted">
                      {insight.repositories.join(" · ")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
