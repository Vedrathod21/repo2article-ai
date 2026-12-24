"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ChangeIntelligenceReport } from "@/lib/analysis/change-intelligence";

interface SnapshotOption {
  id: string;
  repositoryUrl: string;
  repositoryName: string;
  commitSha: string | null;
  completedAt: string;
  fileCount: number;
}

interface CommitItem {
  sha: string;
  shortSha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}

export default function ChangeIntelligencePage() {
  const [snapshots, setSnapshots] = useState<SnapshotOption[]>([]);
  const [githubTokenConfigured, setGithubTokenConfigured] = useState(false);
  const [repoUrl, setRepoUrl] = useState("");
  const [commits, setCommits] = useState<CommitItem[]>([]);
  const [baseRef, setBaseRef] = useState("");
  const [headRef, setHeadRef] = useState("HEAD");
  const [baseJobId, setBaseJobId] = useState("");
  const [headJobId, setHeadJobId] = useState("");
  const [report, setReport] = useState<ChangeIntelligenceReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/changes")
      .then((r) => r.json())
      .then((d) => {
        const list: SnapshotOption[] = d.snapshots || [];
        setSnapshots(list);
        setGithubTokenConfigured(Boolean(d.githubTokenConfigured));
        if (list.length >= 1) {
          setHeadJobId(list[0].id);
          setRepoUrl(list[0].repositoryUrl);
        }
        if (list.length >= 2) {
          setBaseJobId(list[1].id);
        }
      })
      .catch(() => {});
  }, []);

  async function loadCommits() {
    setError("");
    setLoading(true);
    setCommits([]);
    try {
      const res = await fetch(`/api/changes?repositoryUrl=${encodeURIComponent(repoUrl.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to fetch commits.");
      const list: CommitItem[] = data.commits || [];
      setCommits(list);
      if (list.length >= 2) {
        setHeadRef(list[0].shortSha);
        setBaseRef(list[Math.min(4, list.length - 1)].shortSha);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load commits.");
    } finally {
      setLoading(false);
    }
  }

  async function runGitHubCompare() {
    setError("");
    setLoading(true);
    setReport(null);
    try {
      const res = await fetch("/api/changes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "github-compare",
          repositoryUrl: repoUrl.trim(),
          baseRef: baseRef.trim(),
          headRef: headRef.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Commit comparison failed.");
      setReport(data.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Commit comparison failed.");
    } finally {
      setLoading(false);
    }
  }

  async function runSnapshotDiff() {
    setError("");
    setLoading(true);
    setReport(null);
    try {
      const res = await fetch("/api/changes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "snapshot-diff",
          baseJobId,
          headJobId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Snapshot diff failed.");
      setReport(data.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Snapshot diff failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <header className="mb-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          09 · GitHub Change Intelligence
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory md:text-5xl">
          Commit & Release Diffs
        </h1>
        <p className="mt-3 max-w-2xl text-cd-muted">
          Track engineering evolution across GitHub commits or compare two saved
          analysis snapshots to uncover fresh, evidence-backed article topics from
          real code changes.
        </p>
      </header>

      <div className="mb-6 rounded-cd border border-cd-border bg-cd-midnight/70 px-4 py-3 text-xs text-cd-silver">
        <span className="font-mono uppercase tracking-wider text-cd-gold">
          GitHub Auth:{" "}
        </span>
        {githubTokenConfigured
          ? "Server-side GITHUB_TOKEN configured (supports higher limits and authorized private repos)."
          : "Unauthenticated public GitHub API (60 req/hr). Use Snapshot Diff below for offline comparison."}
      </div>

      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        {/* Live GitHub Commit Compare */}
        <section className="cd-card p-6">
          <h2 className="font-heading text-2xl text-cd-ivory">
            Compare GitHub Commits
          </h2>
          <p className="mt-1 text-xs text-cd-muted">
            Inspect changed files between two refs or commit SHAs on any public
            (or token-authorized) GitHub repository.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
                Repository URL
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo"
                  className="flex-1 rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory focus:border-cd-blue focus:outline-none"
                />
                <button
                  type="button"
                  onClick={loadCommits}
                  disabled={loading || !repoUrl.trim()}
                  className="cd-btn-outline shrink-0 px-3 py-2 text-xs disabled:opacity-40"
                >
                  Fetch Commits
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
                  Base Ref / SHA
                </label>
                <input
                  type="text"
                  value={baseRef}
                  onChange={(e) => setBaseRef(e.target.value)}
                  placeholder="e.g. v1.0.0 or abc1234"
                  className="w-full rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory focus:border-cd-blue focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
                  Head Ref / SHA
                </label>
                <input
                  type="text"
                  value={headRef}
                  onChange={(e) => setHeadRef(e.target.value)}
                  placeholder="e.g. main or HEAD"
                  className="w-full rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory focus:border-cd-blue focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={runGitHubCompare}
              disabled={loading || !repoUrl.trim() || !baseRef.trim() || !headRef.trim()}
              className="cd-btn-primary w-full py-2.5 text-sm font-medium disabled:opacity-40"
            >
              {loading ? "Analyzing…" : "Analyze Commit Range"}
            </button>
          </div>

          {commits.length > 0 && (
            <div className="mt-4 max-h-48 overflow-y-auto rounded-lg border border-cd-border bg-cd-midnight/60 p-3">
              <p className="mb-2 font-mono text-[10px] uppercase text-cd-muted">
                Recent Commits (click to set Base)
              </p>
              <div className="space-y-1.5">
                {commits.map((c) => (
                  <button
                    key={c.sha}
                    type="button"
                    onClick={() => setBaseRef(c.shortSha)}
                    className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs hover:bg-cd-surface"
                  >
                    <span className="truncate text-cd-silver">
                      <span className="font-mono text-cd-gold">{c.shortSha}</span>{" "}
                      {c.message}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-cd-muted">
                      {c.author}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Offline Analysis Snapshot Diff */}
        <section className="cd-card p-6">
          <h2 className="font-heading text-2xl text-cd-ivory">
            Compare Saved Snapshots
          </h2>
          <p className="mt-1 text-xs text-cd-muted">
            Works completely offline and in demo mode by comparing file trees
            across two completed analysis runs.
          </p>

          {snapshots.length < 2 ? (
            <div className="mt-5 rounded-lg border border-cd-border bg-cd-midnight/50 p-6 text-center text-xs text-cd-muted">
              Run at least two analyses to compare snapshots.{" "}
              <Link href="/analyze" className="text-cd-gold hover:underline">
                Analyze a repository →
              </Link>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
                  Baseline Snapshot
                </label>
                <select
                  value={baseJobId}
                  onChange={(e) => setBaseJobId(e.target.value)}
                  className="w-full rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory"
                >
                  {snapshots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.repositoryName} ({s.fileCount} files · {s.commitSha ? s.commitSha.slice(0, 7) : s.id.slice(0, 6)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
                  Target Snapshot
                </label>
                <select
                  value={headJobId}
                  onChange={(e) => setHeadJobId(e.target.value)}
                  className="w-full rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-sm text-cd-ivory"
                >
                  {snapshots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.repositoryName} ({s.fileCount} files · {s.commitSha ? s.commitSha.slice(0, 7) : s.id.slice(0, 6)})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={runSnapshotDiff}
                disabled={loading || !baseJobId || !headJobId || baseJobId === headJobId}
                className="cd-btn-outline w-full py-2.5 text-sm disabled:opacity-40"
              >
                Compare Snapshots
              </button>
            </div>
          )}
        </section>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {report && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="cd-card p-5">
              <p className="font-mono text-[10px] uppercase text-cd-muted">Source</p>
              <p className="mt-2 font-heading text-2xl text-cd-ivory">
                {report.mode === "github-compare" ? "GitHub Diff" : "Snapshot Diff"}
              </p>
            </div>
            <div className="cd-card p-5">
              <p className="font-mono text-[10px] uppercase text-cd-muted">Files Changed</p>
              <p className="mt-2 font-heading text-3xl text-cd-gold">
                {report.totalFilesChanged}
              </p>
            </div>
            <div className="cd-card p-5">
              <p className="font-mono text-[10px] uppercase text-cd-muted">Lines Added / Removed</p>
              <p className="mt-2 font-heading text-2xl text-emerald-400">
                +{report.totalAdditions} <span className="text-rose-400">-{report.totalDeletions}</span>
              </p>
            </div>
            <div className="cd-card p-5">
              <p className="font-mono text-[10px] uppercase text-cd-muted">New Opportunities</p>
              <p className="mt-2 font-heading text-3xl text-cd-silver">
                {report.opportunities.length}
              </p>
            </div>
          </div>

          {report.opportunities.length > 0 && (
            <section className="cd-card p-6">
              <h2 className="mb-4 font-heading text-2xl text-cd-ivory">
                Article Opportunities from Engineering Changes
              </h2>
              <div className="space-y-3">
                {report.opportunities.map((opp) => (
                  <article
                    key={opp.id}
                    className="rounded-lg border border-cd-border bg-cd-midnight/60 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] uppercase text-cd-gold">
                          {opp.category} · {opp.articleType} · {opp.commitRef}
                        </p>
                        <h3 className="mt-1 font-heading text-xl text-cd-ivory">
                          {opp.title}
                        </h3>
                      </div>
                      <span className="rounded border border-cd-border px-2 py-0.5 font-mono text-[10px] text-cd-silver">
                        Impact {opp.impactScore}/100
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-cd-platinum">{opp.rationale}</p>
                    <p className="mt-2 font-mono text-[11px] text-cd-muted">
                      Evidence: {opp.evidenceFiles.join(", ")}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {report.highImpactFiles.length > 0 && (
            <section className="cd-card overflow-x-auto p-6">
              <h2 className="mb-4 font-heading text-2xl text-cd-ivory">
                High-Impact Changed Files
              </h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-cd-border font-mono text-[10px] uppercase text-cd-muted">
                  <tr>
                    <th className="py-2 pr-4">File Path</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Delta</th>
                    <th className="py-2 text-right">Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cd-border/50">
                  {report.highImpactFiles.map((f) => (
                    <tr key={f.filename}>
                      <td className="py-2.5 pr-4 font-mono text-cd-silver">{f.filename}</td>
                      <td className="py-2.5 pr-4 text-cd-platinum">{f.category}</td>
                      <td className="py-2.5 pr-4 uppercase text-cd-muted">{f.status}</td>
                      <td className="py-2.5 pr-4 font-mono">
                        <span className="text-emerald-400">+{f.additions}</span>{" "}
                        <span className="text-rose-400">-{f.deletions}</span>
                      </td>
                      <td className="py-2.5 text-right font-mono text-cd-gold">
                        {f.impactScore}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
