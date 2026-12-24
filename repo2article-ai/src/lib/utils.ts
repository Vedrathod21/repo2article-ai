/**
 * Utility helpers — no external runtime deps required.
 */

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

export function isValidGitHubUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    if (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com") {
      return false;
    }
    const parts = parsed.pathname.split("/").filter(Boolean);
    return parts.length >= 2;
  } catch {
    return false;
  }
}

export function parseGitHubUrl(url: string): { owner: string; repo: string } | null {
  if (!isValidGitHubUrl(url)) return null;
  const parsed = new URL(url.trim());
  const parts = parsed.pathname.split("/").filter(Boolean);
  return { owner: parts[0], repo: parts[1].replace(/\.git$/, "") };
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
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

export function typeBadgeColor(t: string): string {
  if (t.includes("Security")) return "text-rose-300 bg-rose-500/10";
  if (t.includes("AI") || t.includes("ML")) return "text-violet-300 bg-violet-500/10";
  if (t.includes("Architecture") || t.includes("System")) return "text-blue-300 bg-blue-500/10";
  if (t.includes("Performance")) return "text-amber-300 bg-amber-500/10";
  return "text-[#AAB7C8] bg-[#101827]";
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}
