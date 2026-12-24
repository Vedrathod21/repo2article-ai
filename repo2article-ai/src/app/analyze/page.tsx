"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { isValidGitHubUrl } from "@/lib/utils";
import type { AnalysisJob } from "@/lib/types";

const STAGES = [
  "Connecting to GitHub",
  "Fetching repository metadata",
  "Scanning project files",
  "Analyzing source code",
  "Identifying technical implementations",
  "Discovering article opportunities",
  "Researching SEO keywords",
  "Classifying article difficulty",
  "Generating final report",
];

export default function AnalyzePage() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [job, setJob] = useState<AnalysisJob | null>(null);
  const [polling, setPolling] = useState(false);
  const [useMock, setUseMock] = useState(true);

  const pollJob = useCallback(async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs?id=${jobId}`);
      const data = await res.json();
      if (data.job) {
        setJob(data.job);
        if (data.job.status === "COMPLETED") {
          setPolling(false);
          // Navigate to opportunities after short delay
          setTimeout(() => router.push(`/opportunities?job=${jobId}`), 800);
        } else if (data.job.status === "FAILED") {
          setPolling(false);
          setError(data.job.error || "Analysis failed");
        }
      }
    } catch {
      /* keep polling */
    }
  }, [router]);

  useEffect(() => {
    if (!polling || !job?.id) return;
    const interval = setInterval(() => pollJob(job.id), 600);
    return () => clearInterval(interval);
  }, [polling, job?.id, pollJob]);

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const trimmed = url.trim();
    if (!isValidGitHubUrl(trimmed) && !useMock) {
      setError("Please enter a valid GitHub repository URL (e.g. https://github.com/owner/repo)");
      return;
    }
    if (!trimmed && useMock) {
      setUrl("https://github.com/cloud-dynasty/repo2article-ai");
    }

    setJob(null);
    setPolling(true);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repositoryUrl: trimmed || "https://github.com/cloud-dynasty/repo2article-ai",
          mock: useMock,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to start analysis");
        setPolling(false);
        return;
      }
      setJob(data.job);
    } catch (err) {
      setError("Network error. Please try again.");
      setPolling(false);
    }
  }

  return (
    <div>
      <header className="mb-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          02 · Repository Analyzer
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory md:text-5xl">
          Analyze Repository
        </h1>
        <p className="mt-3 max-w-xl text-cd-muted">
          Paste a public GitHub URL. The engine will inspect real source code,
          discover implemented features, and surface evidence-backed article
          opportunities.
        </p>
      </header>

      <form onSubmit={handleAnalyze} className="mb-10 max-w-2xl">
        <label className="mb-2 block font-mono text-[10px] uppercase tracking-wider text-cd-muted">
          GitHub Repository URL
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://github.com/username/repository-name"
            className="flex-1 rounded-cd border border-cd-border bg-cd-surface px-4 py-3 text-sm text-cd-ivory placeholder:text-cd-muted/50 focus:border-cd-blue focus:outline-none focus:ring-1 focus:ring-cd-blue"
            disabled={polling}
          />
          <button
            type="submit"
            disabled={polling}
            className="cd-btn-primary px-6 py-3 text-sm font-medium disabled:opacity-50"
          >
            {polling ? "Analyzing…" : "Analyze Repository"}
          </button>
        </div>

        <label className="mt-4 flex items-center gap-2 text-sm text-cd-muted">
          <input
            type="checkbox"
            checked={useMock}
            onChange={(e) => setUseMock(e.target.checked)}
            className="rounded border-cd-border"
            disabled={polling}
          />
          Demo mode (offline mock analysis — no GitHub API required)
        </label>

        {error && (
          <p className="mt-3 text-sm text-rose-400">{error}</p>
        )}
      </form>

      {/* Progress */}
      {job && (
        <div className="cd-card max-w-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-heading text-xl text-cd-ivory">
              Analysis Progress
            </h2>
            <span className="font-mono text-sm text-cd-gold">
              {job.progressPercent}%
            </span>
          </div>

          {/* Progress bar */}
          <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-cd-midnight">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cd-blue to-cd-violet transition-all duration-500"
              style={{ width: `${job.progressPercent}%` }}
            />
          </div>

          <p className="mb-4 text-sm text-cd-silver">{job.progressStage}</p>

          <ul className="space-y-2">
            {STAGES.map((stage, i) => {
              const reached =
                job.progressPercent >= ((i + 1) / STAGES.length) * 100 ||
                job.status === "COMPLETED";
              return (
                <li
                  key={stage}
                  className={`flex items-center gap-2 text-sm ${
                    reached ? "text-cd-silver" : "text-cd-muted/40"
                  }`}
                >
                  <span
                    className={`inline-block h-1.5 w-1.5 rounded-full ${
                      reached ? "bg-cd-gold" : "bg-cd-border"
                    }`}
                  />
                  {stage}
                </li>
              );
            })}
          </ul>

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
