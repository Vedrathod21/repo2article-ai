"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import { CloudDynastyEmblem } from "@/components/CloudDynastyEmblem";
import type { DashboardStats, Difficulty, StrategyStage } from "@/lib/types";

interface ExtendedDashboardStats extends DashboardStats {
  totalFilesAnalyzed?: number;
  technologiesDetected?: number;
  generatedArticles?: number;
  strategyPipeline?: Record<StrategyStage, number>;
}

const DIFF_ORDER: Difficulty[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXPERT"];
const DIFF_BAR_COLORS: Record<Difficulty, string> = {
  BEGINNER: "bg-emerald-400",
  INTERMEDIATE: "bg-sky-400",
  ADVANCED: "bg-amber-400",
  EXPERT: "bg-violet-400",
};

const PIPELINE_STAGES: Array<{ key: StrategyStage; label: string }> = [
  { key: "backlog", label: "Backlog" },
  { key: "planned", label: "Planned" },
  { key: "drafting", label: "Drafting" },
  { key: "review", label: "Review" },
  { key: "published", label: "Published" },
];

export default function DashboardPage() {
  const [stats, setStats] = useState<ExtendedDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/jobs")
      .then((r) => r.json())
      .then((data) => {
        setStats(data.stats || null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const cards = [
    {
      label: "Repositories",
      value: stats?.totalUniqueRepositories ?? 0,
      accent: "text-cd-silver",
    },
    {
      label: "Files Analyzed",
      value: stats?.totalFilesAnalyzed ?? 0,
      accent: "text-cd-platinum",
    },
    {
      label: "Technologies",
      value: stats?.technologiesDetected ?? 0,
      accent: "text-sky-400",
    },
    {
      label: "Opportunities",
      value: stats?.verifiedOpportunities ?? stats?.totalOpportunities ?? 0,
      accent: "text-cd-gold",
    },
    {
      label: "Draft Articles",
      value: stats?.generatedArticles ?? 0,
      accent: "text-emerald-400",
    },
    {
      label: "Advanced / Expert",
      value: (stats?.advancedArticles ?? 0) + (stats?.expertArticles ?? 0),
      accent: "text-violet-400",
    },
  ];

  const totalDiff = DIFF_ORDER.reduce(
    (sum, d) => sum + (stats?.difficultyBreakdown?.[d] || 0),
    0
  );
  const maxTypeCount = Math.max(
    1,
    ...(stats?.typeBreakdown || []).map((t) => t.count)
  );
  const totalPipeline = PIPELINE_STAGES.reduce(
    (sum, s) => sum + (stats?.strategyPipeline?.[s.key] || 0),
    0
  );

  return (
    <div>
      {/* 01 · THE ENTRANCE */}
      <header className="relative mb-10 overflow-hidden rounded-[16px] border border-cd-platinum/20 bg-gradient-to-br from-cd-midnight/95 via-cd-surface/80 to-cd-black p-8 md:p-10 shadow-cd">
        <div className="pointer-events-none absolute -right-10 -top-10 opacity-20">
          <CloudDynastyEmblem size={210} />
        </div>
        <div className="relative">
          <p className="font-mono text-[10px] uppercase tracking-[0.34em] text-cd-gold">
            01 · The Entrance · Cloud Dynasty
          </p>
          <h1 className="mt-3 max-w-3xl font-heading text-4xl font-semibold tracking-tight text-cd-ivory md:text-5xl lg:text-6xl">
            Content Intelligence
          </h1>
          <p className="mt-2 font-display text-xl italic text-cd-platinum md:text-2xl">
            We were never made to fit the sky — we were made to redefine infinity.
          </p>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-cd-muted">
            Convert real GitHub engineering work into evidence-backed article
            opportunities, verified technical blueprints, SEO keyword clusters,
            and publication-ready drafts.
          </p>
        </div>
      </header>

      {/* Primary CTAs */}
      <div className="mb-10 flex flex-wrap items-center gap-3">
        <Link
          href="/analyze"
          className="cd-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm font-medium"
        >
          Analyze New Repository
          <span aria-hidden>→</span>
        </Link>
        <Link
          href="/studio"
          className="cd-btn-outline inline-flex items-center gap-2 px-5 py-3 text-sm"
        >
          Open Article Studio
        </Link>
        <Link
          href="/repositories"
          className="cd-btn-outline inline-flex items-center gap-2 px-5 py-3 text-sm"
        >
          Repo Intelligence
        </Link>
      </div>

      {/* Overview Stats */}
      <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => (
          <div key={c.label} className="cd-card p-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
              {c.label}
            </p>
            <p className={`mt-2 font-heading text-3xl font-semibold ${c.accent}`}>
              {loading ? "—" : c.value}
            </p>
          </div>
        ))}
      </div>

      {/* Content Pipeline Overview */}
      <div className="cd-card mb-10 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-xl text-cd-ivory">
              Content Pipeline Overview
            </h2>
            <p className="mt-0.5 text-xs text-cd-muted">
              Live editorial roadmap stages from Content Strategy Planner.
            </p>
          </div>
          <Link href="/strategy" className="text-xs text-cd-gold hover:underline">
            Manage Roadmap →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {PIPELINE_STAGES.map((st) => (
            <div
              key={st.key}
              className="rounded-lg border border-cd-border/70 bg-cd-midnight/60 p-3"
            >
              <p className="font-mono text-[10px] uppercase text-cd-muted">
                {st.label}
              </p>
              <p className="mt-1 font-heading text-2xl text-cd-ivory">
                {loading ? "—" : stats?.strategyPipeline?.[st.key] ?? 0}
              </p>
            </div>
          ))}
        </div>
        {totalPipeline === 0 && !loading && (
          <p className="mt-3 text-xs text-cd-muted">
            Tip: Add discovered opportunities or content gaps into your roadmap
            to track drafting progress.
          </p>
        )}
      </div>

      {/* Breakdown visualizers */}
      {totalDiff > 0 && stats && (
        <div className="mb-10 grid gap-6 lg:grid-cols-2">
          <div className="cd-card p-6">
            <h2 className="font-heading text-xl text-cd-ivory">
              Difficulty Distribution
            </h2>
            <p className="mt-1 text-xs text-cd-muted">
              Based on verified technical complexity across latest repository snapshots.
            </p>
            <div className="mt-5 space-y-3">
              {DIFF_ORDER.map((d) => {
                const count = stats.difficultyBreakdown[d] || 0;
                const pct = totalDiff ? Math.round((count / totalDiff) * 100) : 0;
                return (
                  <div key={d}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-mono text-[11px] text-cd-silver">{d}</span>
                      <span className="text-cd-muted">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-cd-midnight">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${DIFF_BAR_COLORS[d]}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="cd-card p-6">
            <h2 className="font-heading text-xl text-cd-ivory">
              Top Article Types
            </h2>
            <p className="mt-1 text-xs text-cd-muted">
              Primary classification assigned to each discovered topic.
            </p>
            <div className="mt-5 space-y-3">
              {stats.typeBreakdown.slice(0, 6).map((item) => {
                const pct = Math.round((item.count / maxTypeCount) * 100);
                return (
                  <div key={item.type}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-cd-silver">{item.type}</span>
                      <span className="font-mono text-cd-muted">{item.count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-cd-midnight">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cd-blue to-cd-violet transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-heading text-2xl text-cd-ivory">Recent Analyses</h2>
          {stats?.recentAnalyses?.length ? (
            <Link href="/history" className="text-xs text-cd-gold hover:underline">
              View all history →
            </Link>
          ) : null}
        </div>

        {!stats?.recentAnalyses?.length ? (
          <div className="cd-card p-10 text-center">
            <p className="text-cd-muted">
              No analyses yet. Paste a public GitHub repository URL to discover
              evidence-backed article opportunities.
            </p>
            <Link
              href="/analyze"
              className="mt-4 inline-block text-sm text-cd-gold hover:underline"
            >
              Go to Repository Analyzer →
            </Link>
          </div>
        ) : (
          <div className="cd-card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-cd-border text-cd-muted">
                  <th className="px-5 py-3 font-medium">Repository</th>
                  <th className="px-5 py-3 font-medium">Opportunities</th>
                  <th className="px-5 py-3 font-medium">Commit</th>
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
                    <td className="px-5 py-3">
                      <Link
                        href={`/opportunities?job=${encodeURIComponent(job.id)}`}
                        className="text-cd-ivory hover:text-cd-gold hover:underline"
                      >
                        {job.repositoryMeta?.fullName || job.repositoryUrl}
                      </Link>
                      {job.mode === "demo" && (
                        <span className="ml-2 font-mono text-[10px] uppercase text-cd-muted">
                          Demo
                        </span>
                      )}
                      {job.isCached && (
                        <span className="ml-2 font-mono text-[10px] uppercase text-cd-gold">
                          Cached
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-cd-platinum">
                      {job.opportunities.length}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-cd-muted">
                      {job.commitSha ? job.commitSha.slice(0, 7) : "—"}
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

      {/* THE LIGHT REALM — Signature Contrast Section (05) */}
      <section className="cd-light-realm mt-14 p-8 md:p-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.32em] text-[#315D91]">
              A Different Dimension · 05
            </p>
            <h2 className="mt-3 font-heading text-3xl font-semibold leading-tight text-[#080F1D] md:text-4xl">
              Not everything extraordinary lives in darkness.{" "}
              <span className="font-display font-normal italic text-[#315D91]">
                Some things are born in light.
              </span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#364152]">
              A dedicated space for clarity, evidence-backed engineering insight,
              and mapping how your code evolves into enduring technical authority.
            </p>
          </div>
          <Link
            href="/reports"
            className="inline-flex shrink-0 items-center gap-2 rounded-[10px] border border-[#080F1D]/25 bg-[#080F1D] px-6 py-3 font-nav text-xs uppercase tracking-[0.14em] text-[#F4F3EF] transition-colors hover:border-[#C8A96B] hover:bg-[#101827]"
          >
            Discover the Vision
            <span aria-hidden>↗</span>
          </Link>
        </div>
      </section>

      {/* The Seven Pillars — Architectural Mapping */}
      <section className="mt-14">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
              Brand Architecture · Seven Pillars
            </p>
            <h2 className="mt-1 font-heading text-2xl text-cd-ivory">
              The Ecosystem of Creation
            </h2>
          </div>
          <p className="font-display text-sm italic text-cd-platinum">
            Royal in presence. Futuristic in execution. Eternal in identity.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {[
            { num: "01", title: "Entrance", sub: "Dashboard", href: "/" },
            { num: "02", title: "Identity", sub: "Repo Analyzer", href: "/analyze" },
            { num: "03", title: "Empire", sub: "Repo Ecosystem", href: "/repositories" },
            { num: "04", title: "Creation", sub: "Article Studio", href: "/studio" },
            { num: "05", title: "Vision", sub: "Reports & Graph", href: "/reports" },
            { num: "06", title: "Legacy", sub: "Change Diffs", href: "/changes" },
            { num: "07", title: "Connection", sub: "Integrations", href: "/settings" },
          ].map((pillar) => (
            <Link
              key={pillar.num}
              href={pillar.href}
              className="group rounded-[12px] border border-cd-border bg-cd-midnight/70 p-4 transition-all hover:border-cd-gold/50 hover:-translate-y-0.5"
            >
              <span className="font-mono text-[10px] tracking-[0.2em] text-cd-gold">
                {pillar.num}
              </span>
              <p className="mt-2 font-heading text-lg text-cd-ivory group-hover:text-cd-silver">
                {pillar.title}
              </p>
              <p className="mt-0.5 font-nav text-[11px] text-cd-muted">
                {pillar.sub}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
