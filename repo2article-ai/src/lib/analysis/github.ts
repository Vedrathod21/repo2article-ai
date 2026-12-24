/**
 * GitHub Repository Integration
 * Fetches public repo metadata and file tree safely.
 * Never executes repository code.
 */

import { parseGitHubUrl } from "../utils";
import type { RepositoryMeta, SourceFile } from "../types";

const GITHUB_API = "https://api.github.com";

export async function fetchRepositoryMeta(
  url: string,
  token?: string
): Promise<RepositoryMeta> {
  const parsed = parseGitHubUrl(url);
  if (!parsed) throw new Error("Invalid GitHub repository URL");

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Repo2Article-AI/1.0",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${GITHUB_API}/repos/${parsed.owner}/${parsed.repo}`, {
    headers,
  });

  if (res.status === 404) throw new Error("Repository not found or is private");
  if (res.status === 403) throw new Error("GitHub API rate limit or access denied");
  if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);

  const data = await res.json();

  // Languages
  let languages: Record<string, number> = {};
  try {
    const langRes = await fetch(
      `${GITHUB_API}/repos/${parsed.owner}/${parsed.repo}/languages`,
      { headers }
    );
    if (langRes.ok) languages = await langRes.json();
  } catch {
    /* ignore */
  }

  // Latest commit
  let commitSha = data.default_branch || "main";
  try {
    const commitRes = await fetch(
      `${GITHUB_API}/repos/${parsed.owner}/${parsed.repo}/commits/${data.default_branch}`,
      { headers }
    );
    if (commitRes.ok) {
      const commitData = await commitRes.json();
      commitSha = commitData.sha || commitSha;
    }
  } catch {
    /* ignore */
  }

  return {
    id: String(data.id),
    name: data.name,
    fullName: data.full_name,
    url: data.html_url,
    description: data.description,
    defaultBranch: data.default_branch,
    language: data.language,
    languages,
    stars: data.stargazers_count || 0,
    forks: data.forks_count || 0,
    topics: data.topics || [],
    license: data.license?.spdx_id || null,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    commitSha,
    isPrivate: data.private,
  };
}

export async function fetchReadme(
  owner: string,
  repo: string,
  token?: string
): Promise<string | null> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.raw+json",
    "User-Agent": "Repo2Article-AI/1.0",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(
      `${GITHUB_API}/repos/${owner}/${repo}/readme`,
      { headers }
    );
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export async function fetchFileTree(
  owner: string,
  repo: string,
  branch: string,
  token?: string
): Promise<SourceFile[]> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Repo2Article-AI/1.0",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(
    `${GITHUB_API}/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,
    { headers }
  );

  if (!res.ok) {
    // Fallback: try without recursive for large repos
    return [];
  }

  const data = await res.json();
  const files: SourceFile[] = [];

  const interestingExts = new Set([
    ".ts", ".tsx", ".js", ".jsx", ".py", ".go", ".rs", ".java", ".kt",
    ".rb", ".php", ".cs", ".cpp", ".c", ".h", ".swift", ".scala",
    ".json", ".yaml", ".yml", ".toml", ".md", ".sql", ".prisma",
    ".dockerfile", ".tf", ".sh",
  ]);

  for (const item of data.tree || []) {
    if (item.type !== "blob") continue;
    if (item.size > 500_000) continue; // skip large files
    const path: string = item.path;
    if (path.includes("node_modules/") || path.includes("vendor/") || path.includes(".git/")) continue;

    const ext = path.includes(".") ? "." + path.split(".").pop()!.toLowerCase() : "";
    const isInteresting =
      interestingExts.has(ext) ||
      path.endsWith("Dockerfile") ||
      path.endsWith("Makefile") ||
      path === "package.json" ||
      path === "Cargo.toml" ||
      path === "go.mod" ||
      path === "requirements.txt" ||
      path === "pyproject.toml";

    if (!isInteresting) continue;

    files.push({
      path,
      language: detectLanguage(path),
      size: item.size || 0,
      hash: item.sha,
    });
  }

  // Cap at reasonable number
  return files.slice(0, 200);
}

export async function fetchFileContent(
  owner: string,
  repo: string,
  path: string,
  token?: string
): Promise<string | null> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.raw+json",
    "User-Agent": "Repo2Article-AI/1.0",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(
      `${GITHUB_API}/repos/${owner}/${repo}/contents/${path}`,
      { headers }
    );
    if (!res.ok) return null;
    const text = await res.text();
    // Limit content size for analysis
    return text.slice(0, 30_000);
  } catch {
    return null;
  }
}

function detectLanguage(path: string): string | null {
  const map: Record<string, string> = {
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".py": "Python",
    ".go": "Go",
    ".rs": "Rust",
    ".java": "Java",
    ".kt": "Kotlin",
    ".rb": "Ruby",
    ".php": "PHP",
    ".cs": "C#",
    ".cpp": "C++",
    ".c": "C",
    ".swift": "Swift",
    ".scala": "Scala",
    ".sql": "SQL",
    ".md": "Markdown",
    ".json": "JSON",
    ".yaml": "YAML",
    ".yml": "YAML",
  };
  const ext = path.includes(".") ? "." + path.split(".").pop()!.toLowerCase() : "";
  return map[ext] || null;
}
