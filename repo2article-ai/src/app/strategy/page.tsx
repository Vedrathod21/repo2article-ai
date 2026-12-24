"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { difficultyColor, escapeCsvCell } from "@/lib/utils";
import type {
  AnalysisJob,
  ContentStrategyItem,
  StrategyPriority,
  StrategyStage,
} from "@/lib/types";

const STAGES: Array<{ key: StrategyStage; label: string }> = [
  { key: "backlog", label: "Backlog" },
  { key: "planned", label: "Planned" },
  { key: "drafting", label: "Drafting" },
  { key: "review", label: "Review" },
  { key: "published", label: "Published" },
];

export default function StrategyPage() {
  const [items, setItems] = useState<ContentStrategyItem[]>([]);
  const [jobs, setJobs] = useState<AnalysisJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [stageFilter, setStageFilter] = useState<StrategyStage | "ALL">("ALL");
  const [priorityFilter, setPriorityFilter] = useState<StrategyPriority | "ALL">("ALL");
  const [selectedJobId, setSelectedJobId] = useState("");
  const [selectedOppId, setSelectedOppId] = useState("");
  const [notice, setNotice] = useState("");

  async function loadAll() {
    const [stratRes, jobsRes] = await Promise.all([
      fetch("/api/strategy"),
      fetch("/api/jobs"),
    ]);
    const stratData = await stratRes.json();
    const jobsData = await jobsRes.json();
    setItems(stratData.items || []);
    const completed = (jobsData.jobs || []).filter(
      (j: AnalysisJob) => j.status === "COMPLETED"
    );
    setJobs(completed);
    if (!selectedJobId && completed.length > 0) {
      setSelectedJobId(completed[0].id);
      setSelectedOppId(completed[0].opportunities[0]?.id || "");
    }
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAddOpportunity(e: React.FormEvent) {
    e.preventDefault();
    const job = jobs.find((j) => j.id === selectedJobId);
    const opp = job?.opportunities.find((o) => o.id === selectedOppId);
    if (!job || !opp) return;

    const res = await fetch("/api/strategy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: opp.title,
        primaryKeyword: opp.primaryKeyword,
        articleType: opp.articleType,
        difficulty: opp.difficulty,
        repositoryName: job.repositoryMeta?.fullName || job.repositoryUrl,
        jobId: job.id,
        opportunityId: opp.id,
        stage: "planned",
        priority:
          opp.difficulty === "EXPERT" || opp.difficulty === "ADVANCED"
            ? "high"
            : "medium",
        notes: opp.technicalSummary.slice(0, 200),
      }),
    });
    if (res.ok) {
      setNotice("Added topic to content roadmap.");
      setTimeout(() => setNotice(""), 2000);
      loadAll();
    }
  }

  async function handleUpdate(
    id: string,
    patch: Partial<Pick<ContentStrategyItem, "stage" | "priority" | "targetDate" | "notes">>
  ) {
    const res = await fetch("/api/strategy", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    if (res.ok) {
      const data = await res.json();
      setItems((prev) => prev.map((it) => (it.id === id ? data.item : it)));
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/strategy?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) setItems((prev) => prev.filter((it) => it.id !== id));
  }

  const filtered = useMemo(
    () =>
      items.filter((i) => {
        if (stageFilter !== "ALL" && i.stage !== stageFilter) return false;
        if (priorityFilter !== "ALL" && i.priority !== priorityFilter) return false;
        return true;
      }),
    [items, stageFilter, priorityFilter]
  );

  const stageCounts = useMemo(() => {
    const counts: Record<StrategyStage, number> = {
      backlog: 0,
      planned: 0,
      drafting: 0,
      review: 0,
      published: 0,
    };
    for (const i of items) counts[i.stage] += 1;
    return counts;
  }, [items]);

  function exportCsv() {
    const rows = [
      ["Title", "Primary Keyword", "Stage", "Priority", "Target Date", "Repository", "Type", "Difficulty"],
      ...filtered.map((i) => [
        i.title,
        i.primaryKeyword,
        i.stage,
        i.priority,
        i.targetDate || "",
        i.repositoryName,
        i.articleType,
        i.difficulty,
      ]),
    ];
    const csv = rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "repo2article-content-strategy.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const selectedJob = jobs.find((j) => j.id === selectedJobId);

  return (
    <div>
      <header className="mb-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          07 · Content Strategy Planner
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory md:text-5xl">
          Editorial Roadmap
        </h1>
        <p className="mt-3 max-w-2xl text-cd-muted">
          Prioritize discovered topics, assign publishing stages and target
          dates, and move high-value engineering articles straight into the
          Article Studio.
        </p>
      </header>

      {notice && (
        <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">
          {notice}
        </div>
      )}

      {/* Pipeline Summary Cards */}
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {STAGES.map((st) => (
          <button
            key={st.key}
            type="button"
            onClick={() =>
              setStageFilter((prev) => (prev === st.key ? "ALL" : st.key))
            }
            className={`cd-card p-4 text-left transition-colors ${
              stageFilter === st.key ? "border-cd-gold/60" : ""
            }`}
          >
            <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
              {st.label}
            </p>
            <p className="mt-1 font-heading text-2xl text-cd-ivory">
              {stageCounts[st.key]}
            </p>
          </button>
        ))}
      </div>

      {/* Add from discovered opportunity */}
      {jobs.length > 0 && (
        <form onSubmit={handleAddOpportunity} className="cd-card mb-6 p-4">
          <p className="mb-3 font-mono text-[10px] uppercase tracking-wider text-cd-gold">
            Add Verified Opportunity to Roadmap
          </p>
          <div className="flex flex-wrap gap-3">
            <select
              value={selectedJobId}
              onChange={(e) => {
                setSelectedJobId(e.target.value);
                const found = jobs.find((j) => j.id === e.target.value);
                setSelectedOppId(found?.opportunities[0]?.id || "");
              }}
              className="rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.repositoryMeta?.fullName || j.repositoryUrl}
                </option>
              ))}
            </select>
            <select
              value={selectedOppId}
              onChange={(e) => setSelectedOppId(e.target.value)}
              className="min-w-[260px] flex-1 rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
            >
              {(selectedJob?.opportunities || []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>
            <button type="submit" className="cd-btn-primary px-4 py-2 text-xs font-medium">
              + Add to Roadmap
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value as StrategyStage | "ALL")}
          className="rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-xs text-cd-ivory"
        >
          <option value="ALL">All Stages</option>
          {STAGES.map((st) => (
            <option key={st.key} value={st.key}>
              {st.label}
            </option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(e) =>
            setPriorityFilter(e.target.value as StrategyPriority | "ALL")
          }
          className="rounded-lg border border-cd-border bg-cd-surface px-3 py-2 text-xs text-cd-ivory"
        >
          <option value="ALL">All Priorities</option>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>
        <button
          type="button"
          onClick={exportCsv}
          disabled={!filtered.length}
          className="cd-btn-outline ml-auto px-3 py-2 text-xs disabled:opacity-40"
        >
          Export Roadmap CSV
        </button>
      </div>

      {loading ? (
        <p className="text-cd-muted">Loading roadmap…</p>
      ) : !filtered.length ? (
        <div className="cd-card p-10 text-center text-sm text-cd-muted">
          No roadmap items yet. Add opportunities above, from{" "}
          <Link href="/opportunities" className="text-cd-gold hover:underline">
            Article Opportunities
          </Link>
          , or from the{" "}
          <Link href="/repositories" className="text-cd-gold hover:underline">
            Content Gap Analyzer
          </Link>
          .
        </div>
      ) : (
        <div className="cd-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-cd-border text-cd-muted">
                <th className="px-4 py-3 font-medium">Topic / Keyword</th>
                <th className="px-4 py-3 font-medium">Stage</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Target Date</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-cd-border/40 last:border-0 hover:bg-cd-midnight/40"
                >
                  <td className="px-4 py-3">
                    <p className="text-cd-ivory">{item.title}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-cd-muted">
                      {item.primaryKeyword} · {item.repositoryName}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded border px-1.5 py-0.5 text-[10px] ${difficultyColor(
                        item.difficulty
                      )}`}
                    >
                      {item.difficulty}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={item.stage}
                      onChange={(e) =>
                        handleUpdate(item.id, {
                          stage: e.target.value as StrategyStage,
                        })
                      }
                      className="rounded border border-cd-border bg-cd-midnight px-2 py-1 text-xs text-cd-ivory"
                    >
                      {STAGES.map((st) => (
                        <option key={st.key} value={st.key}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={item.priority}
                      onChange={(e) =>
                        handleUpdate(item.id, {
                          priority: e.target.value as StrategyPriority,
                        })
                      }
                      className="rounded border border-cd-border bg-cd-midnight px-2 py-1 text-xs text-cd-ivory"
                    >
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="date"
                      value={item.targetDate || ""}
                      onChange={(e) =>
                        handleUpdate(item.id, { targetDate: e.target.value })
                      }
                      className="rounded border border-cd-border bg-cd-midnight px-2 py-1 text-xs text-cd-ivory"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-3 text-xs">
                      {item.jobId && item.opportunityId && (
                        <Link
                          href={`/studio?job=${encodeURIComponent(item.jobId)}&opp=${encodeURIComponent(item.opportunityId)}`}
                          className="text-cd-gold hover:underline"
                        >
                          Draft
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="text-rose-400/80 hover:text-rose-300 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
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
