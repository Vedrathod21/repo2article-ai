/**
 * Non-secret workspace preferences store (globalThis-backed).
 * Never stores API keys or credentials.
 */

import type { WorkspacePreferences } from "../types";

export const DEFAULT_PREFERENCES: WorkspacePreferences = {
  defaultLength: "standard",
  defaultTone: "architectural",
  defaultDepth: "INTERMEDIATE",
  defaultAudience: "Full-stack & backend software engineers",
  defaultSeoLevel: "balanced",
  defaultExportFormat: "markdown",
  useCommitCache: true,
};

const globalForPrefs = globalThis as typeof globalThis & {
  __repo2articlePrefs?: WorkspacePreferences;
};

export function getPreferences(): WorkspacePreferences {
  if (!globalForPrefs.__repo2articlePrefs) {
    globalForPrefs.__repo2articlePrefs = { ...DEFAULT_PREFERENCES };
  }
  return globalForPrefs.__repo2articlePrefs;
}

export function updatePreferences(
  patch: Partial<WorkspacePreferences>
): WorkspacePreferences {
  const current = getPreferences();
  const next: WorkspacePreferences = {
    defaultLength:
      patch.defaultLength && ["concise", "standard", "deep-dive"].includes(patch.defaultLength)
        ? patch.defaultLength
        : current.defaultLength,
    defaultTone:
      patch.defaultTone &&
      ["architectural", "tutorial", "pragmatic", "editorial"].includes(patch.defaultTone)
        ? patch.defaultTone
        : current.defaultTone,
    defaultDepth:
      patch.defaultDepth &&
      ["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXPERT"].includes(patch.defaultDepth)
        ? patch.defaultDepth
        : current.defaultDepth,
    defaultAudience:
      typeof patch.defaultAudience === "string" && patch.defaultAudience.trim()
        ? patch.defaultAudience.trim().slice(0, 120)
        : current.defaultAudience,
    defaultSeoLevel:
      patch.defaultSeoLevel && ["balanced", "high", "minimal"].includes(patch.defaultSeoLevel)
        ? patch.defaultSeoLevel
        : current.defaultSeoLevel,
    defaultExportFormat:
      patch.defaultExportFormat &&
      ["markdown", "html", "json"].includes(patch.defaultExportFormat)
        ? patch.defaultExportFormat
        : current.defaultExportFormat,
    useCommitCache:
      typeof patch.useCommitCache === "boolean"
        ? patch.useCommitCache
        : current.useCommitCache,
  };
  globalForPrefs.__repo2articlePrefs = next;
  return next;
}
