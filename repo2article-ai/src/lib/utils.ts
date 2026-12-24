/**
 * Utility helpers — no external runtime deps required.
 */

const GITHUB_OWNER_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const GITHUB_REPO_RE = /^[a-zA-Z0-9._-]{1,100}$/;

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

export function isValidGitHubUrl(url: string): boolean {
  return parseGitHubUrl(url) !== null;
}

export function parseGitHubUrl(url: string): { owner: string; repo: string } | null {
  if (!url || typeof url !== "string") return null;
  try {
    const trimmed = url.trim();
    const parsed = new URL(trimmed);

    // Restrict strictly to HTTPS (or HTTP normalized if user omitted, no other schemes)
    if (parsed.protocol !== "https:") {
      return null;
    }
    // Block embedded credentials (user:pass@github.com)
    if (parsed.username || parsed.password) {
      return null;
    }
    // Strict hostname allowlist
    const host = parsed.hostname.toLowerCase();
    if (host !== "github.com" && host !== "www.github.com") {
      return null;
    }
    // Default HTTPS port only
    if (parsed.port && parsed.port !== "443") {
      return null;
    }

    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;

    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, "");

    if (
      !GITHUB_OWNER_RE.test(owner) ||
      !GITHUB_REPO_RE.test(repo) ||
      repo === "." ||
      repo === ".." ||
      repo.includes("..")
    ) {
      return null;
    }

    return { owner, repo };
  } catch {
    return null;
  }
}

export function normalizeGitHubUrl(url: string): string | null {
  const parsed = parseGitHubUrl(url);
  if (!parsed) return null;
  return `https://github.com/${parsed.owner}/${parsed.repo}`;
}

export function safeGitHubBlobUrl(
  owner: string,
  repo: string,
  branch: string,
  filePath: string
): string | null {
  if (
    !GITHUB_OWNER_RE.test(owner) ||
    !GITHUB_REPO_RE.test(repo) ||
    !branch ||
    filePath.includes("..") ||
    filePath.startsWith("/")
  ) {
    return null;
  }
  const encodedPath = filePath
    .split("/")
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/blob/${encodeURIComponent(branch)}/${encodedPath}`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function difficultyColor(d: string): string {
  switch (d) {
    case "BEGINNER":
      return "text-emerald-400 bg-emerald-400/10 border-emerald-400/20";
    case "INTERMEDIATE":
      return "text-sky-400 bg-sky-400/10 border-sky-400/20";
    case "ADVANCED":
      return "text-amber-400 bg-amber-400/10 border-amber-400/20";
    case "EXPERT":
      return "text-violet-400 bg-violet-400/10 border-violet-400/20";
    default:
      return "text-[#D9E0E8] bg-[#101827] border-[#252F3D]";
  }
}

export function difficultyRank(d: string): number {
  switch (d) {
    case "EXPERT":
      return 4;
    case "ADVANCED":
      return 3;
    case "INTERMEDIATE":
      return 2;
    case "BEGINNER":
      return 1;
    default:
      return 0;
  }
}

export function evidenceStatusColor(status: string): string {
  switch (status) {
    case "IMPLEMENTED":
      return "text-emerald-300 bg-emerald-500/10 border border-emerald-500/20";
    case "PARTIALLY_IMPLEMENTED":
      return "text-amber-300 bg-amber-500/10 border border-amber-500/20";
    case "DOCUMENTED_ONLY":
      return "text-sky-300 bg-sky-500/10 border border-sky-500/20";
    case "PLANNED":
      return "text-slate-300 bg-slate-500/10 border border-slate-500/20";
    default:
      return "text-[#AAB7C8] bg-[#080F1D] border border-[#252F3D]";
  }
}

export function evidenceStatusLabel(status: string): string {
  switch (status) {
    case "IMPLEMENTED":
      return "Implemented";
    case "PARTIALLY_IMPLEMENTED":
      return "Partial";
    case "DOCUMENTED_ONLY":
      return "Docs Only";
    case "PLANNED":
      return "Planned";
    default:
      return status;
  }
}

export function typeBadgeColor(t: string): string {
  if (t.includes("Security")) return "text-rose-300 bg-rose-500/10 border border-rose-500/20";
  if (t.includes("AI") || t.includes("ML")) return "text-violet-300 bg-violet-500/10 border border-violet-500/20";
  if (t.includes("Architecture") || t.includes("System")) return "text-blue-300 bg-blue-500/10 border border-blue-500/20";
  if (t.includes("Performance")) return "text-amber-300 bg-amber-500/10 border border-amber-500/20";
  if (t.includes("Case Study")) return "text-[#C8A96B] bg-[#C8A96B]/10 border border-[#C8A96B]/20";
  if (t.includes("Troubleshooting")) return "text-orange-300 bg-orange-500/10 border border-orange-500/20";
  return "text-[#AAB7C8] bg-[#080F1D] border border-[#252F3D]";
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = String(value ?? "");
  // Prevent spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function computeOverallScore(scores?: {
  technicalValue: number;
  implementationEvidence: number;
  seoOpportunity: number;
  originality: number;
  portfolioValue: number;
}): number {
  if (!scores) return 0;
  return (
    scores.technicalValue * 0.25 +
    scores.implementationEvidence * 0.25 +
    scores.seoOpportunity * 0.2 +
    scores.originality * 0.15 +
    scores.portfolioValue * 0.15
  );
}
