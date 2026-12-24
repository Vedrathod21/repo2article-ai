"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type {
  AnalysisJob,
  ArticleDraft,
  ArticleDraftStatus,
  ArticleLength,
  ArticleTone,
  Difficulty,
  SeoLevel,
} from "@/lib/types";

function StudioContent() {
  const searchParams = useSearchParams();
  const initialJobId = searchParams.get("job");
  const initialOppId = searchParams.get("opp");
  const initialDraftId = searchParams.get("draft");

  const [jobs, setJobs] = useState<AnalysisJob[]>([]);
  const [drafts, setDrafts] = useState<ArticleDraft[]>([]);
  const [activeDraft, setActiveDraft] = useState<ArticleDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Generator controls
  const [genJobId, setGenJobId] = useState(initialJobId || "");
  const [genOppId, setGenOppId] = useState(initialOppId || "");
  const [length, setLength] = useState<ArticleLength>("standard");
  const [tone, setTone] = useState<ArticleTone>("architectural");
  const [depth, setDepth] = useState<Difficulty>("INTERMEDIATE");
  const [seoLevel, setSeoLevel] = useState<SeoLevel>("balanced");
  const [audience, setAudience] = useState("Full-stack & backend software engineers");
  const [useAI, setUseAI] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [jobsRes, draftsRes] = await Promise.all([
        fetch("/api/jobs"),
        fetch("/api/articles"),
      ]);
      const jobsData = await jobsRes.json();
      const draftsData = await draftsRes.json();
      const completed = (jobsData.jobs || []).filter(
        (j: AnalysisJob) => j.status === "COMPLETED"
      );
      setJobs(completed);
      const loadedDrafts: ArticleDraft[] = draftsData.drafts || [];
      setDrafts(loadedDrafts);

      if (initialDraftId) {
        const found = loadedDrafts.find((d) => d.id === initialDraftId);
        if (found) setActiveDraft(found);
      } else if (!activeDraft && loadedDrafts.length > 0 && !initialOppId) {
        setActiveDraft(loadedDrafts[0]);
      }

      if (!genJobId && completed.length > 0) {
        const target = initialJobId
          ? completed.find((j: AnalysisJob) => j.id === initialJobId) || completed[0]
          : completed[0];
        setGenJobId(target.id);
        if (initialOppId) {
          setGenOppId(initialOppId);
        } else if (target.opportunities.length > 0) {
          setGenOppId(target.opportunities[0].id);
        }
      }
      setLoading(false);
    } catch {
      setLoading(false);
    }
  }, [activeDraft, genJobId, initialDraftId, initialJobId, initialOppId]);

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function showNotice(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(""), 2400);
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!genJobId || !genOppId) {
      setError("Select a completed repository analysis and article opportunity.");
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/articles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: genJobId,
          opportunityId: genOppId,
          useAI,
          controls: { length, tone, depth, seoLevel, audience },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate draft");
      } else {
        setDrafts((prev) => [data.draft, ...prev]);
        setActiveDraft(data.draft);
        showNotice(
          data.enrichmentNote
            ? `Draft generated. ${data.enrichmentNote}`
            : data.draft.generationSource === "llm-hybrid"
            ? "Draft generated and enriched with configured AI provider."
            : "Draft generated from verified repository evidence."
        );
      }
    } catch {
      setError("Network error while generating draft.");
    }
    setGenerating(false);
  }

  async function handleSave() {
    if (!activeDraft) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/articles/${encodeURIComponent(activeDraft.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: activeDraft.title,
          status: activeDraft.status,
          sections: activeDraft.sections,
          seoMeta: activeDraft.seoMeta,
          controls: activeDraft.controls,
        }),
      });
      const data = await res.json();
      if (res.ok && data.draft) {
        setActiveDraft(data.draft);
        setDrafts((prev) =>
          prev.map((d) => (d.id === data.draft.id ? data.draft : d))
        );
        showNotice(`Saved revision v${data.draft.revision} · audit updated`);
      } else {
        setError(data.error || "Failed to save draft.");
      }
    } catch {
      setError("Network error while saving.");
    }
    setSaving(false);
  }

  async function handleRegenerateSection(sectionId: string) {
    if (!activeDraft) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/articles/${encodeURIComponent(activeDraft.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "regenerate_section", sectionId }),
      });
      const data = await res.json();
      if (res.ok && data.draft) {
        setActiveDraft(data.draft);
        setDrafts((prev) =>
          prev.map((d) => (d.id === data.draft.id ? data.draft : d))
        );
        showNotice("Section regenerated.");
      }
    } catch {
      setError("Failed to regenerate section.");
    }
    setSaving(false);
  }

  async function handleDuplicate() {
    if (!activeDraft) return;
    const res = await fetch(`/api/articles/${encodeURIComponent(activeDraft.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "duplicate" }),
    });
    const data = await res.json();
    if (res.ok && data.draft) {
      setDrafts((prev) => [data.draft, ...prev]);
      setActiveDraft(data.draft);
      showNotice("Draft duplicated.");
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/articles/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const remaining = drafts.filter((d) => d.id !== id);
      setDrafts(remaining);
      setActiveDraft(remaining[0] || null);
      showNotice("Draft deleted.");
    }
  }

  function exportJson() {
    if (!activeDraft) return;
    const blob = new Blob([JSON.stringify(activeDraft, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeDraft.seoMeta.slug || "article"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const selectedJob = jobs.find((j) => j.id === genJobId);
  const scoreColor = (s: number) =>
    s >= 80 ? "text-emerald-400" : s >= 60 ? "text-amber-400" : "text-rose-400";

  return (
    <div>
      <header className="mb-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          05 · Article Studio & Workspace
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory md:text-5xl">
          Technical Article Studio
        </h1>
        <p className="mt-3 max-w-2xl text-cd-muted">
          Generate, edit, audit, and export publication-ready technical drafts
          grounded in real repository evidence. Source code lines are never
          fabricated — paste verified excerpts into the guided slots before
          publishing.
        </p>
      </header>

      {notice && (
        <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">
          {notice}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Generator controls bar */}
      <form onSubmit={handleGenerate} className="cd-card mb-8 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-xl text-cd-ivory">
            New Evidence-Grounded Draft
          </h2>
          {!jobs.length && !loading && (
            <Link href="/analyze" className="text-xs text-cd-gold hover:underline">
              Analyze a repository first →
            </Link>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
              Repository Snapshot
            </label>
            <select
              value={genJobId}
              onChange={(e) => {
                const id = e.target.value;
                setGenJobId(id);
                const found = jobs.find((j) => j.id === id);
                setGenOppId(found?.opportunities[0]?.id || "");
              }}
              className="w-full rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
            >
              <option value="">Select repository…</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.repositoryMeta?.fullName || j.repositoryUrl}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
              Article Opportunity
            </label>
            <select
              value={genOppId}
              onChange={(e) => setGenOppId(e.target.value)}
              className="w-full rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
            >
              <option value="">Select opportunity…</option>
              {(selectedJob?.opportunities || []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title} [{o.difficulty}]
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
              Length
            </label>
            <select
              value={length}
              onChange={(e) => setLength(e.target.value as ArticleLength)}
              className="w-full rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
            >
              <option value="concise">Concise (~650 words)</option>
              <option value="standard">Standard (~1,100 words)</option>
              <option value="deep-dive">Deep Dive (~1,650 words)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
              Tone & Depth
            </label>
            <div className="flex gap-2">
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as ArticleTone)}
                className="flex-1 rounded-lg border border-cd-border bg-cd-midnight px-2 py-2 text-xs text-cd-ivory"
              >
                <option value="architectural">Architectural</option>
                <option value="tutorial">Tutorial</option>
                <option value="pragmatic">Pragmatic</option>
                <option value="editorial">Editorial</option>
              </select>
              <select
                value={depth}
                onChange={(e) => setDepth(e.target.value as Difficulty)}
                className="flex-1 rounded-lg border border-cd-border bg-cd-midnight px-2 py-2 text-xs text-cd-ivory"
              >
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
                <option value="EXPERT">Expert</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
              SEO Level & Audience
            </label>
            <div className="flex gap-2">
              <select
                value={seoLevel}
                onChange={(e) => setSeoLevel(e.target.value as SeoLevel)}
                className="w-28 rounded-lg border border-cd-border bg-cd-midnight px-2 py-2 text-xs text-cd-ivory"
              >
                <option value="minimal">Minimal</option>
                <option value="balanced">Balanced</option>
                <option value="high">High (FAQ)</option>
              </select>
              <input
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-cd-border bg-cd-midnight px-2.5 py-2 text-xs text-cd-ivory"
                placeholder="Target audience"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-cd-muted">
            <input
              type="checkbox"
              checked={useAI}
              onChange={(e) => setUseAI(e.target.checked)}
              className="rounded border-cd-border bg-cd-surface"
            />
            Enrich draft with server-configured AI provider (falls back safely if unset)
          </label>
          <button
            type="submit"
            disabled={generating || !genJobId || !genOppId}
            className="cd-btn-primary px-5 py-2 text-xs font-medium disabled:opacity-40"
          >
            {generating ? "Generating…" : "Generate Article Draft"}
          </button>
        </div>
      </form>

      {/* Workspace Grid: Drafts List | Editor | Quality Auditor */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Saved Drafts */}
        <aside className="cd-card p-4 xl:col-span-3">
          <p className="mb-3 font-mono text-[10px] uppercase tracking-wider text-cd-muted">
            Saved Drafts ({drafts.length})
          </p>
          {!drafts.length ? (
            <p className="text-xs text-cd-muted">
              No drafts yet. Generate one above or launch from Article
              Opportunities.
            </p>
          ) : (
            <ul className="space-y-2">
              {drafts.map((d) => (
                <li
                  key={d.id}
                  onClick={() => setActiveDraft(d)}
                  className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                    activeDraft?.id === d.id
                      ? "border-cd-gold/50 bg-cd-midnight"
                      : "border-cd-border/60 bg-cd-midnight/40 hover:bg-cd-midnight/80"
                  }`}
                >
                  <p className="text-xs font-medium text-cd-ivory line-clamp-2">
                    {d.title}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-cd-muted">
                    <span className="uppercase">{d.status}</span>
                    <span className={scoreColor(d.audit.overallScore)}>
                      Audit {d.audit.overallScore}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Active Draft Editor */}
        <section className="xl:col-span-6">
          {!activeDraft ? (
            <div className="cd-card p-10 text-center text-sm text-cd-muted">
              Select or generate a draft to start editing sections and SEO
              metadata.
            </div>
          ) : (
            <div className="cd-card space-y-5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cd-border pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={activeDraft.status}
                    onChange={(e) =>
                      setActiveDraft({
                        ...activeDraft,
                        status: e.target.value as ArticleDraftStatus,
                      })
                    }
                    className="rounded border border-cd-border bg-cd-midnight px-2.5 py-1 font-mono text-[11px] uppercase text-cd-ivory"
                  >
                    <option value="draft">Draft</option>
                    <option value="review">In Review</option>
                    <option value="ready">Ready</option>
                    <option value="published">Published</option>
                  </select>
                  <span className="font-mono text-[10px] text-cd-muted">
                    v{activeDraft.revision} · {activeDraft.audit.wordCount} words ·{" "}
                    {activeDraft.audit.estimatedReadMinutes} min read
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="cd-btn-primary px-3.5 py-1.5 text-xs font-medium disabled:opacity-50"
                  >
                    {saving ? "Saving…" : "Save & Audit"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDuplicate}
                    className="cd-btn-outline px-2.5 py-1.5 text-xs"
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(activeDraft.id)}
                    className="rounded border border-rose-500/30 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10"
                  >
                    Delete
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
                  Article Title
                </label>
                <input
                  type="text"
                  value={activeDraft.title}
                  onChange={(e) =>
                    setActiveDraft({ ...activeDraft, title: e.target.value })
                  }
                  className="w-full rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 font-heading text-xl text-cd-ivory focus:border-cd-blue focus:outline-none"
                />
              </div>

              {/* SEO Metadata Editor */}
              <div className="rounded-lg border border-cd-border/70 bg-cd-midnight/50 p-4 space-y-3">
                <p className="font-mono text-[10px] uppercase tracking-wider text-cd-gold">
                  SEO Metadata
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-cd-muted">
                      SEO Title
                    </label>
                    <input
                      type="text"
                      value={activeDraft.seoMeta.seoTitle}
                      onChange={(e) =>
                        setActiveDraft({
                          ...activeDraft,
                          seoMeta: {
                            ...activeDraft.seoMeta,
                            seoTitle: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded border border-cd-border bg-cd-surface px-2.5 py-1.5 text-xs text-cd-ivory"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-cd-muted">
                      URL Slug
                    </label>
                    <input
                      type="text"
                      value={activeDraft.seoMeta.slug}
                      onChange={(e) =>
                        setActiveDraft({
                          ...activeDraft,
                          seoMeta: {
                            ...activeDraft.seoMeta,
                            slug: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded border border-cd-border bg-cd-surface px-2.5 py-1.5 font-mono text-xs text-cd-ivory"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 flex justify-between text-[11px] text-cd-muted">
                    <span>Meta Description</span>
                    <span>{activeDraft.seoMeta.metaDescription.length} chars</span>
                  </label>
                  <textarea
                    rows={2}
                    value={activeDraft.seoMeta.metaDescription}
                    onChange={(e) =>
                      setActiveDraft({
                        ...activeDraft,
                        seoMeta: {
                          ...activeDraft.seoMeta,
                          metaDescription: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded border border-cd-border bg-cd-surface px-2.5 py-1.5 text-xs text-cd-ivory"
                  />
                </div>
              </div>

              {/* Editable Sections */}
              <div className="space-y-4">
                {activeDraft.sections.map((section) => (
                  <div
                    key={section.id}
                    className="rounded-lg border border-cd-border/70 bg-cd-midnight/40 p-4"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={section.heading}
                        onChange={(e) =>
                          setActiveDraft({
                            ...activeDraft,
                            sections: activeDraft.sections.map((s) =>
                              s.id === section.id
                                ? { ...s, heading: e.target.value }
                                : s
                            ),
                          })
                        }
                        className="flex-1 bg-transparent font-heading text-lg text-cd-ivory focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRegenerateSection(section.id)}
                        disabled={saving}
                        className="font-mono text-[10px] uppercase text-cd-gold hover:underline disabled:opacity-40"
                      >
                        Regenerate
                      </button>
                    </div>
                    <textarea
                      rows={6}
                      value={section.content}
                      onChange={(e) =>
                        setActiveDraft({
                          ...activeDraft,
                          sections: activeDraft.sections.map((s) =>
                            s.id === section.id
                              ? { ...s, content: e.target.value }
                              : s
                          ),
                        })
                      }
                      className="w-full rounded border border-cd-border/60 bg-cd-surface/80 px-3 py-2 font-mono text-xs leading-relaxed text-cd-silver focus:border-cd-blue focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              {/* Export & Publishing Payload Center */}
              <div className="space-y-3 border-t border-cd-border pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 font-mono text-[10px] uppercase text-cd-muted">
                    Export:
                  </span>
                  <a
                    href={`/api/articles/${encodeURIComponent(activeDraft.id)}?format=docx`}
                    className="cd-btn-primary px-3 py-1.5 text-xs font-medium"
                  >
                    DOCX (.docx)
                  </a>
                  <a
                    href={`/api/articles/${encodeURIComponent(activeDraft.id)}?format=markdown`}
                    className="cd-btn-outline px-3 py-1.5 text-xs"
                  >
                    Markdown (.md)
                  </a>
                  <a
                    href={`/api/articles/${encodeURIComponent(activeDraft.id)}?format=html`}
                    className="cd-btn-outline px-3 py-1.5 text-xs"
                  >
                    HTML (.html)
                  </a>
                  <button
                    type="button"
                    onClick={exportJson}
                    className="cd-btn-outline px-3 py-1.5 text-xs"
                  >
                    JSON (.json)
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 font-mono text-[10px] uppercase text-cd-muted">
                    Publishing Payloads:
                  </span>
                  <a
                    href={`/api/articles/${encodeURIComponent(activeDraft.id)}?format=wordpress`}
                    className="cd-btn-outline px-2.5 py-1 text-[11px]"
                  >
                    WordPress JSON
                  </a>
                  <a
                    href={`/api/articles/${encodeURIComponent(activeDraft.id)}?format=medium`}
                    className="cd-btn-outline px-2.5 py-1 text-[11px]"
                  >
                    Medium JSON
                  </a>
                  <a
                    href={`/api/articles/${encodeURIComponent(activeDraft.id)}?format=notion`}
                    className="cd-btn-outline px-2.5 py-1 text-[11px]"
                  >
                    Notion Blocks
                  </a>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Live Quality Auditor Panel */}
        <aside className="xl:col-span-3">
          {activeDraft ? (
            <div className="cd-card sticky top-6 p-5 space-y-5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-cd-gold">
                  Quality Auditor
                </p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span
                    className={`font-heading text-4xl font-semibold ${scoreColor(
                      activeDraft.audit.overallScore
                    )}`}
                  >
                    {activeDraft.audit.overallScore}
                  </span>
                  <span className="text-xs text-cd-muted">/ 100 internal score</span>
                </div>
              </div>

              <div className="space-y-3">
                {activeDraft.audit.dimensions.map((dim) => (
                  <div key={dim.key}>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-cd-silver">{dim.label}</span>
                      <span className={`font-mono ${scoreColor(dim.score)}`}>
                        {dim.score}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-cd-midnight">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cd-blue to-cd-gold transition-all"
                        style={{ width: `${dim.score}%` }}
                      />
                    </div>
                    <p className="mt-0.5 text-[10px] text-cd-muted">{dim.note}</p>
                  </div>
                ))}
              </div>

              {activeDraft.audit.recommendations.length > 0 && (
                <div className="border-t border-cd-border pt-4">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                    Improvements
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs text-cd-platinum">
                    {activeDraft.audit.recommendations.map((rec, i) => (
                      <li key={i}>• {rec}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeDraft.evidencePaths.length > 0 && (
                <div className="border-t border-cd-border pt-4">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-cd-muted">
                    Grounded Files
                  </p>
                  <ul className="mt-2 space-y-1 font-mono text-[11px] text-cd-gold">
                    {activeDraft.evidencePaths.slice(0, 6).map((p) => (
                      <li key={p} className="truncate">
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="cd-card p-6 text-xs text-cd-muted">
              The Quality Auditor evaluates evidence coverage, readability,
              originality, structure, SEO metadata, and completeness for the
              active draft.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense fallback={<p className="text-cd-muted">Loading studio…</p>}>
      <StudioContent />
    </Suspense>
  );
}
