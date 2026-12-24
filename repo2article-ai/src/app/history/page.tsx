"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import type { AnalysisJob } from "@/lib/types";

export default function HistoryPage() {
  const [jobs, setJobs] = useState<AnalysisJob[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/jobs")
      .then((r) => r.json())
      .then((data) => {
        setJobs(data.jobs || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div>
      <header className="mb-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          05 · Repository History
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory">
          Analysis History
        </h1>
        <p className="mt-3 text-cd-muted">
          Previous repository analyses. Re-open results or re-analyze.
        </p>
      </header>

      {loading ? (
        <p className="text-cd-muted">Loading…</p>
      ) : !jobs.length ? (
        <div className="cd-card p-10 text-center">
          <p className="text-cd-muted">No history yet.</p>
          <Link href="/analyze" className="mt-3 inline-block text-cd-gold text-sm">
            Analyze a repository →
          </Link>
        </div>
      ) : (
        <div className="cd-card overflow-hidden">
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
                  <td className="px-5 py-3 text-cd-silver">
                    {j.repositoryMeta?.fullName || j.repositoryUrl}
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
                    {j.status === "COMPLETED" && (
                      <Link
                        href={`/opportunities?job=${j.id}`}
                        className="text-cd-gold text-xs hover:underline"
                      >
                        View
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
