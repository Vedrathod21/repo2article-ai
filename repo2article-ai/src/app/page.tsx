"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import type { DashboardStats } from "@/lib/types";

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/jobs")
      .then((r) => r.json())
      .then((data) => {
        setStats(data.stats);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const cards = [
    {
      label: "Repositories Analyzed",
      value: stats?.totalRepositories ?? 0,
      accent: "text-cd-blue",
    },
    {
      label: "Article Opportunities",
      value: stats?.totalOpportunities ?? 0,
      accent: "text-cd-gold",
    },
    {
      label: "Advanced Articles",
      value: stats?.advancedArticles ?? 0,
      accent: "text-amber-400",
    },
    {
      label: "Expert Articles",
      value: stats?.expertArticles ?? 0,
      accent: "text-violet-400",
    },
  ];

  return (
    <div>
      {/* Header */}
      <header className="mb-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          01 · Dashboard
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory md:text-5xl">
          Content Intelligence
        </h1>
        <p className="mt-3 max-w-xl text-cd-muted">
          Transform GitHub repositories into evidence-based technical article
          opportunities. Paste a URL. Discover topics worth writing.
        </p>
      </header>

      {/* CTA */}
      <div className="mb-10">
        <Link
          href="/analyze"
          className="cd-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm font-medium"
        >
          Analyze New Repository
          <span aria-hidden>→</span>
        </Link>
      </div>

      {/* Stats */}
      <div className="mb-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="cd-card p-5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
              {c.label}
            </p>
            <p className={`mt-2 font-heading text-3xl font-semibold ${c.accent}`}>
              {loading ? "—" : c.value}
            </p>
          </div>
        ))}
      </div>

      {/* Recent */}
      <section>
        <h2 className="mb-4 font-heading text-2xl text-cd-ivory">
          Recent Analyses
        </h2>
        {!stats?.recentAnalyses?.length ? (
          <div className="cd-card p-8 text-center">
            <p className="text-cd-muted">
              No analyses yet. Start by analyzing a public GitHub repository.
            </p>
            <Link
              href="/analyze"
              className="mt-4 inline-block text-sm text-cd-gold hover:underline"
            >
              Go to Analyzer →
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
                  <th className="px-5 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentAnalyses.map((job) => (
                  <tr
                    key={job.id}
                    className="border-b border-cd-border/50 last:border-0 hover:bg-cd-midnight/40"
                  >
                    <td className="px-5 py-3 text-cd-silver">
                      {job.repositoryMeta?.fullName || job.repositoryUrl}
                    </td>
                    <td className="px-5 py-3 text-cd-platinum">
                      {job.opportunities.length}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={
                          job.status === "COMPLETED"
                            ? "text-emerald-400"
                            : job.status === "FAILED"
                            ? "text-rose-400"
                            : "text-amber-400"
                        }
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-cd-muted">
                      {formatDate(job.startedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
