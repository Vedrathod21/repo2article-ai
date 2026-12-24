"use client";

import { useEffect, useState } from "react";
import type {
  ArticleLength,
  ArticleTone,
  Difficulty,
  SeoLevel,
  WorkspacePreferences,
} from "@/lib/types";

interface ConfigResponse {
  githubTokenConfigured: boolean;
  aiProviderConfigured: boolean;
  seoProviderConfigured: boolean;
  databaseConfigured: boolean;
  demoModeForced: boolean;
  storageMode: string;
  preferences?: WorkspacePreferences;
}

export default function SettingsPage() {
  const [config, setConfig] = useState<ConfigResponse | null>(null);
  const [prefs, setPrefs] = useState<WorkspacePreferences | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((data: ConfigResponse) => {
        setConfig(data);
        if (data.preferences) setPrefs(data.preferences);
      })
      .catch(() => {});
  }, []);

  async function handleSavePrefs(e: React.FormEvent) {
    e.preventDefault();
    if (!prefs) return;
    setSaving(true);
    const res = await fetch("/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prefs),
    });
    if (res.ok) {
      const data = await res.json();
      setPrefs(data.preferences);
      setSavedNotice("Workspace preferences saved.");
      setTimeout(() => setSavedNotice(""), 2200);
    }
    setSaving(false);
  }

  const badge = (active: boolean | undefined, onLabel: string, offLabel: string) => (
    <span
      className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${
        active
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          : "border-cd-border bg-cd-midnight text-cd-muted"
      }`}
    >
      {config === null ? "Checking…" : active ? onLabel : offLabel}
    </span>
  );

  return (
    <div>
      <header className="mb-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          11 · Settings & Integrations
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory">
          Settings
        </h1>
        <p className="mt-3 max-w-2xl text-cd-muted">
          Configure default article studio preferences and review server-side
          integration status. Secret credentials remain strictly on the server.
        </p>
      </header>

      <div className="max-w-3xl space-y-6">
        {/* Editable Non-Secret Workspace Preferences */}
        {prefs && (
          <form onSubmit={handleSavePrefs} className="cd-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-xl text-cd-ivory">
                Article Studio & Analysis Defaults
              </h2>
              {savedNotice && (
                <span className="text-xs text-emerald-400">{savedNotice}</span>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
                  Default Length
                </label>
                <select
                  value={prefs.defaultLength}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      defaultLength: e.target.value as ArticleLength,
                    })
                  }
                  className="w-full rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
                >
                  <option value="concise">Concise (~650 words)</option>
                  <option value="standard">Standard (~1,100 words)</option>
                  <option value="deep-dive">Deep Dive (~1,650 words)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
                  Default Tone
                </label>
                <select
                  value={prefs.defaultTone}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      defaultTone: e.target.value as ArticleTone,
                    })
                  }
                  className="w-full rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
                >
                  <option value="architectural">Architectural</option>
                  <option value="tutorial">Tutorial</option>
                  <option value="pragmatic">Pragmatic</option>
                  <option value="editorial">Editorial</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
                  Default Technical Depth
                </label>
                <select
                  value={prefs.defaultDepth}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      defaultDepth: e.target.value as Difficulty,
                    })
                  }
                  className="w-full rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
                >
                  <option value="BEGINNER">Beginner</option>
                  <option value="INTERMEDIATE">Intermediate</option>
                  <option value="ADVANCED">Advanced</option>
                  <option value="EXPERT">Expert</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
                  SEO Optimization Level
                </label>
                <select
                  value={prefs.defaultSeoLevel}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      defaultSeoLevel: e.target.value as SeoLevel,
                    })
                  }
                  className="w-full rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
                >
                  <option value="minimal">Minimal</option>
                  <option value="balanced">Balanced</option>
                  <option value="high">High (includes FAQ)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
                  Default Audience
                </label>
                <input
                  type="text"
                  value={prefs.defaultAudience}
                  onChange={(e) =>
                    setPrefs({ ...prefs, defaultAudience: e.target.value })
                  }
                  className="w-full rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-cd-muted">
                  Default Export Format
                </label>
                <select
                  value={prefs.defaultExportFormat}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      defaultExportFormat: e.target.value as "markdown" | "html" | "json",
                    })
                  }
                  className="w-full rounded-lg border border-cd-border bg-cd-midnight px-3 py-2 text-xs text-cd-ivory"
                >
                  <option value="markdown">Markdown (.md)</option>
                  <option value="html">HTML (.html)</option>
                  <option value="json">JSON (.json)</option>
                </select>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-cd-silver">
              <input
                type="checkbox"
                checked={prefs.useCommitCache}
                onChange={(e) =>
                  setPrefs({ ...prefs, useCommitCache: e.target.checked })
                }
                className="rounded border-cd-border bg-cd-surface"
              />
              Enable commit-SHA caching by default to avoid redundant GitHub scans
            </label>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="cd-btn-primary px-5 py-2 text-xs font-medium disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save Preferences"}
              </button>
            </div>
          </form>
        )}

        {/* Integration Status Cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="cd-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg text-cd-ivory">GitHub API</h2>
              {badge(config?.githubTokenConfigured, "Token Set", "Public Limit")}
            </div>
            <p className="mt-2 text-xs text-cd-muted">
              Set <span className="font-mono text-cd-silver">GITHUB_TOKEN</span> server-side
              for higher rate limits and private repositories.
            </p>
          </div>

          <div className="cd-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg text-cd-ivory">AI Provider</h2>
              {badge(config?.aiProviderConfigured, "Key Set", "Static Engine")}
            </div>
            <p className="mt-2 text-xs text-cd-muted">
              Deterministic evidence-grounded engine active. Add{" "}
              <span className="font-mono text-cd-silver">OPENAI_API_KEY</span>{" "}
              for LLM-hybrid enrichment.
            </p>
          </div>

          <div className="cd-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg text-cd-ivory">SEO Data API</h2>
              {badge(config?.seoProviderConfigured, "Connected", "Qualitative")}
            </div>
            <p className="mt-2 text-xs text-cd-muted">
              Configure <span className="font-mono text-cd-silver">SEO_API_KEY</span>{" "}
              to enrich qualitative estimates with verified search volume & KD.
            </p>
          </div>

          <div className="cd-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg text-cd-ivory">Database</h2>
              {badge(config?.databaseConfigured, "Configured", "In-Memory MVP")}
            </div>
            <p className="mt-2 text-xs text-cd-muted">
              Normalized schema ready in{" "}
              <span className="font-mono text-cd-silver">prisma/schema.prisma</span>.
            </p>
          </div>
        </div>

        <div className="cd-card p-6">
          <h2 className="font-heading text-xl text-cd-ivory">
            Verified Security Safeguards
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm text-cd-muted">
            <li>• Strict HTTPS GitHub URL validation on every analysis request</li>
            <li>• Read-only static code analysis — repository scripts are never executed</li>
            <li>• Automatic secret detection and redaction before storing fetched files</li>
            <li>• Per-client sliding-window rate limiting and outbound request timeouts</li>
            <li>• Escaped HTML and formula-safe CSV exports</li>
            <li>• Server-only credential handling — secrets never reach browser code</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
