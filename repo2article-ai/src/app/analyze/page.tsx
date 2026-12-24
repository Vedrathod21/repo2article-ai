"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { isValidGitHubUrl } from "@/lib/utils";
import type { AnalysisJob } from "@/lib/types";

const STAGES: Array<{ key: string; label: string }> = [
  { key: "CONNECTING", label: "Connecting to GitHub" },
  { key: "FETCHING_METADATA", label: "Fetching repository metadata" },
  { key: "SCANNING_FILES", label: "Scanning project files" },
  { key: "ANALYZING_CODE", label: "Analyzing source code" },
  { key: "IDENTIFYING_IMPLEMENTATIONS", label: "Identifying technical implementations" },
  { key: "DISCOVERING_OPPORTUNITIES", label: "Discovering article opportunities" },
  { key: "RESEARCHING_SEO", label: "Researching SEO keywords" },
  { key: "CLASSIFYING", label: "Classifying article difficulty" },
  { key: "COMPLETED", label: "Generating final report" },
];

const STAGE_ORDER = STAGES.map((s) => s.key);

function AnalyzeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialUrl = searchParams.get("url") || "";

  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState("");
  const [job, setJob] = useState<AnalysisJob | null>(null);
  const [polling, setPolling] = useState(false);
  const [forceReanalyze, setForceReanalyze] = useState(false);

  const pollJob = useCallback(
    async (jobId: string) => {
      try {
        const res = await fetch(`/api/jobs?id=${encodeURIComponent(jobId)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.job) {
          setJob(data.job);
          if (data.job.status === "COMPLETED") {
            setPolling(false);
            setTimeout(
              () => router.push(`/opportunities?job=${encodeURIComponent(jobId)}`),
              700
            );
          } else if (data.job.status === "FAILED") {
            setPolling(false);
            setError(data.job.error || "Analysis failed");
          }
        }
      } catch {
        /* keep polling */
      }
    },
    [router]
  );

  useEffect(() => {
    if (!polling || !job?.id) return;
    const interval = setInterval(() => pollJob(job.id), 450);
    return () => clearInterval(interval);
  }, [polling, job?.id, pollJob]);

  async function startAnalysis(targetUrl: string, useMock: boolean) {
    setError("");
    const trimmed = targetUrl.trim();
    if (!useMock && !isValidGitHubUrl(trimmed)) {
      setError(
        "Please enter a valid public GitHub URL starting with https://github.com/owner/repo"
      );
      return;
    }

    setJob(null);
    setPolling(true);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repositoryUrl: trimmed,
          mock: useMock,
          forceReanalyze,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to start analysis");
        setPolling(false);
        return;
      }
      setJob(data.job);
      if (data.job?.status === "COMPLETED") {
        setPolling(false);
        setTimeout(
          () => router.push(`/opportunities?job=${encodeURIComponent(data.job.id)}`),
          700
        );
      } else if (data.job?.status === "FAILED") {
        setPolling(false);
        setError(data.job.error || "Analysis failed");
      }
    } catch {
      setError("Network error. Please try again.");
      setPolling(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startAnalysis(url, false);
  }

  const currentStageIdx = job
    ? job.status === "COMPLETED"
      ? STAGES.length
      : STAGE_ORDER.indexOf(job.status)
    : -1;

  return (
    <div>
      <header className="mb-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          02 · Repository Analyzer
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory md:text-5xl">
          Analyze Repository
        </h1>
        <p className="mt-3 max-w-2xl text-cd-muted">
          Paste a public GitHub repository URL. The backend fetches real
          metadata, README, directory structure, and high-signal source files
          (read-only, never executed) to uncover verified article topics.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="mb-10 max-w-2xl">
        <label
          htmlFor="repo-url-input"
          className="mb-2 block font-mono text-[10px] uppercase tracking-wider text-cd-muted"
        >
          GitHub Repository URL
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="repo-url-input"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://github.com/owner/repository-name"
            className="flex-1 rounded-cd border border-cd-border bg-cd-surface px-4 py-3 text-sm text-cd-ivory placeholder:text-cd-muted/50 focus:border-cd-blue focus:outline-none focus:ring-1 focus:ring-cd-blue"
            disabled={polling}
            required
          />
          <button
            type="submit"
            disabled={polling}
            className="cd-btn-primary px-6 py-3 text-sm font-medium disabled:opacity-50"
          >
            {polling ? "Analyzing…" : "Analyze Repository"}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-cd-muted">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={forceReanalyze}
              onChange={(e) => setForceReanalyze(e.target.checked)}
              disabled={polling}
              className="rounded border-cd-border bg-cd-surface"
            />
            Bypass commit cache (force fresh scan)
          </label>
          <span className="text-cd-border">|</span>
          <button
            type="button"
            disabled={polling}
            onClick={() => {
              const sampleUrl = "https://github.com/cloud-dynasty/repo2article-ai";
              setUrl(sampleUrl);
              startAnalysis(sampleUrl, true);
            }}
            className="text-cd-gold hover:underline disabled:opacity-40"
          >
            Run Offline Sample Demo
          </button>
          <span className="text-cd-border">|</span>
          <Link href="/history" className="text-cd-silver hover:text-cd-gold hover:underline">
            View Analysis History
          </Link>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
          >
            {error}
          </div>
        )}
      </form>

      {/* Real backend progress tracker */}
      {job && (
        <div className="cd-card max-w-2xl p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-heading text-xl text-cd-ivory">
                Analysis Progress
              </h2>
              <p className="mt-0.5 text-xs text-cd-muted">
                {job.repositoryMeta?.fullName || job.repositoryUrl}
                {job.mode === "demo" ? " · Sample Demo" : " · Live GitHub"}
                {job.isCached ? " · Cached Snapshot" : ""}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {polling && job.status !== "COMPLETED" && job.status !== "FAILED" && (
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/jobs", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: job.id, action: "cancel" }),
                    });
                    setPolling(false);
                    setError("Analysis cancelled by user");
                  }}
                  className="rounded border border-rose-500/30 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/10"
                >
                  Cancel
                </button>
              )}
              <span className="font-mono text-sm text-cd-gold">
                {job.progressPercent}%
              </span>
            </div>
          </div>

          <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-cd-midnight">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cd-blue to-cd-violet transition-all duration-300"
              style={{ width: `${job.progressPercent}%` }}
            />
          </div>

          <p className="mb-4 text-sm text-cd-silver">{job.progressStage}</p>

          <ul className="space-y-2">
            {STAGES.map((stage, idx) => {
              const reached = job.status === "COMPLETED" || idx <= currentStageIdx;
              const isCurrent = job.status !== "COMPLETED" && idx === currentStageIdx;
              return (
                <li
                  key={stage.key}
                  className={`flex items-center gap-2.5 text-sm ${
                    reached ? "text-cd-silver" : "text-cd-muted/40"
                  }`}
                >
                  <span
                    className={`inline-block h-1.5 w-1.5 rounded-full ${
                      isCurrent
                        ? "bg-cd-blue"
                        : reached
                        ? "bg-cd-gold"
                        : "bg-cd-border"
                    }`}
                  />
                  <span>{stage.label}</span>
                  {isCurrent && (
                    <span className="font-mono text-[10px] uppercase text-cd-gold">
                      Active
                    </span>
                  )}
                </li>
              );
            })}
          </ul>

          {job.status === "COMPLETED" && (
            <div className="mt-6 flex items-center justify-between border-t border-cd-border pt-4">
              <span className="text-xs text-emerald-400">
                Discovered {job.opportunities.length} opportunities. Opening report…
              </span>
              <Link
                href={`/opportunities?job=${encodeURIComponent(job.id)}`}
                className="text-xs text-cd-gold hover:underline"
              >
                Open now →
              </Link>
            </div>
          )}

          {job.status === "FAILED" && (
            <p className="mt-4 text-sm text-rose-400">
              Failed: {job.error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function AnalyzePage() {
  return (
    <Suspense fallback={<p className="text-cd-muted">Loading analyzer…</p>}>
      <AnalyzeContent />
    </Suspense>
  );
}
