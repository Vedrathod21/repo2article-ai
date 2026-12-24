/**
 * GitHub Repository Integration
 * Fetches public (or token-authorized) repo metadata, README, file tree,
 * and key source files safely with timeouts, path validation, and secret redaction.
 * Never executes repository code.
 */

import { parseGitHubUrl } from "../utils";
import { isSafeRepoPath, redactSecrets, sanitizeUntrustedText } from "../security";
import type { RepositoryMeta, SourceFile } from "../types";

const GITHUB_API = "https://api.github.com";
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_FILE_BYTES = 500_000;
const MAX_CONTENT_CHARS = 30_000;

function githubHeaders(token?: string, accept = "application/vnd.github+json"): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: accept,
    "User-Agent": "Repo2Article-AI/1.0",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function encodeRepoPath(filePath: string): string {
  return filePath
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export async function fetchRepositoryMeta(
  url: string,
  token?: string
): Promise<RepositoryMeta> {
  const parsed = parseGitHubUrl(url);
  if (!parsed) throw new Error("Invalid GitHub repository URL. Use https://github.com/owner/repo");

  const owner = encodeURIComponent(parsed.owner);
  const repo = encodeURIComponent(parsed.repo);
  const headers = githubHeaders(token);

  const res = await fetch(`${GITHUB_API}/repos/${owner}/${repo}`, {
    headers,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (res.status === 404) {
    throw new Error("Repository not found or is private. Check the URL or configure GITHUB_TOKEN for private access.");
  }
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get("x-ratelimit-remaining");
    if (remaining === "0") {
      throw new Error("GitHub API rate limit reached. Try again later, configure GITHUB_TOKEN on the server, or use Sample Demo mode.");
    }
    throw new Error("GitHub API access denied.");
  }
  if (!res.ok) throw new Error(`GitHub API error: HTTP ${res.status}`);

  const data = await res.json();

  // Languages (best effort)
  let languages: Record<string, number> = {};
  try {
    const langRes = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/languages`, {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (langRes.ok) languages = await langRes.json();
  } catch {
    /* ignore */
  }

  // Latest commit SHA for caching/change detection (best effort)
  const defaultBranch: string = data.default_branch || "main";
  let commitSha = defaultBranch;
  try {
    const commitRes = await fetch(
      `${GITHUB_API}/repos/${owner}/${repo}/commits/${encodeURIComponent(defaultBranch)}`,
      {
        headers,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );
    if (commitRes.ok) {
      const commitData = await commitRes.json();
      if (typeof commitData.sha === "string" && commitData.sha.length > 0) {
        commitSha = commitData.sha;
      }
    }
  } catch {
    /* ignore */
  }

  return {
    id: String(data.id),
    name: sanitizeUntrustedText(data.name, 100),
    fullName: sanitizeUntrustedText(data.full_name, 160),
    url: typeof data.html_url === "string" ? data.html_url : `https://github.com/${parsed.owner}/${parsed.repo}`,
    description: data.description ? sanitizeUntrustedText(data.description, 400) : null,
    defaultBranch,
    language: data.language || null,
    languages,
    stars: Number(data.stargazers_count) || 0,
    forks: Number(data.forks_count) || 0,
    topics: Array.isArray(data.topics) ? data.topics.slice(0, 20).map((t: unknown) => sanitizeUntrustedText(String(t), 40)) : [],
    license: data.license?.spdx_id || null,
    createdAt: data.created_at || new Date().toISOString(),
    updatedAt: data.updated_at || new Date().toISOString(),
    commitSha,
    isPrivate: Boolean(data.private),
  };
}

export async function fetchReadme(
  owner: string,
  repo: string,
  token?: string
): Promise<{ content: string | null; redactedCount: number }> {
  try {
    const res = await fetch(
      `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`,
      {
        headers: githubHeaders(token, "application/vnd.github.raw+json"),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );
    if (!res.ok) return { content: null, redactedCount: 0 };
    const text = (await res.text()).slice(0, MAX_CONTENT_CHARS);
    return redactSecrets(text);
  } catch {
    return { content: null, redactedCount: 0 };
  }
}

export async function fetchFileTree(
  owner: string,
  repo: string,
  branch: string,
  token?: string
): Promise<SourceFile[]> {
  try {
    const res = await fetch(
      `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      {
        headers: githubHeaders(token),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );

    if (!res.ok) return [];

    const data = await res.json();
    const files: SourceFile[] = [];

    const interestingExts = new Set([
      ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py", ".go", ".rs",
      ".java", ".kt", ".rb", ".php", ".cs", ".cpp", ".c", ".h", ".swift",
      ".scala", ".json", ".yaml", ".yml", ".toml", ".md", ".sql", ".prisma",
      ".dockerfile", ".tf", ".sh", ".graphql",
    ]);

    for (const item of data.tree || []) {
      if (item.type !== "blob") continue;
      if (typeof item.path !== "string" || !isSafeRepoPath(item.path)) continue;
      if (Number(item.size) > MAX_FILE_BYTES) continue;

      const filePath: string = item.path;
      const lower = filePath.toLowerCase();
      if (
        lower.includes("node_modules/") ||
        lower.includes("vendor/") ||
        lower.includes(".git/") ||
        lower.includes("dist/") ||
        lower.includes(".next/") ||
        lower.includes("build/") ||
        lower.includes("coverage/") ||
        lower.endsWith("package-lock.json") ||
        lower.endsWith("yarn.lock") ||
        lower.endsWith("pnpm-lock.yaml")
      ) {
        continue;
      }

      const ext = lower.includes(".") ? "." + lower.split(".").pop()! : "";
      const isInteresting =
        interestingExts.has(ext) ||
        filePath.endsWith("Dockerfile") ||
        filePath.endsWith("Makefile") ||
        lower.endsWith("package.json") ||
        lower.endsWith("cargo.toml") ||
        lower.endsWith("go.mod") ||
        lower.endsWith("requirements.txt") ||
        lower.endsWith("pyproject.toml");

      if (!isInteresting) continue;

      files.push({
        path: filePath,
        language: detectLanguage(filePath),
        size: Number(item.size) || 0,
        hash: typeof item.sha === "string" ? item.sha : undefined,
      });
    }

    return files.slice(0, 250);
  } catch {
    return [];
  }
}

export async function fetchFileContent(
  owner: string,
  repo: string,
  path: string,
  token?: string
): Promise<{ content: string | null; redactedCount: number }> {
  if (!isSafeRepoPath(path)) return { content: null, redactedCount: 0 };

  try {
    const res = await fetch(
      `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodeRepoPath(path)}`,
      {
        headers: githubHeaders(token, "application/vnd.github.raw+json"),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );
    if (!res.ok) return { content: null, redactedCount: 0 };
    const text = (await res.text()).slice(0, MAX_CONTENT_CHARS);
    return redactSecrets(text);
  } catch {
    return { content: null, redactedCount: 0 };
  }
}

export interface GitHubCommitSummary {
  sha: string;
  shortSha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}

export interface GitHubCompareFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
}

export interface GitHubCompareResult {
  baseRef: string;
  headRef: string;
  aheadBy: number;
  behindBy: number;
  totalCommits: number;
  commits: GitHubCommitSummary[];
  files: GitHubCompareFile[];
}

export async function fetchRecentCommits(
  owner: string,
  repo: string,
  token?: string,
  perPage = 10
): Promise<GitHubCommitSummary[]> {
  const safeLimit = Math.min(Math.max(1, perPage), 30);
  const res = await fetch(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=${safeLimit}`,
    {
      headers: githubHeaders(token),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }
  );
  if (res.status === 404) {
    throw new Error("Repository not found or is private. Check the URL or configure GITHUB_TOKEN.");
  }
  if (res.status === 403 || res.status === 429) {
    throw new Error("GitHub API rate limit reached. Try again later or configure GITHUB_TOKEN.");
  }
  if (!res.ok) {
    throw new Error(`GitHub commits API error: HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!Array.isArray(data)) return [];
  return data.map((c: Record<string, unknown>) => {
    const sha = typeof c.sha === "string" ? c.sha : "";
    const commit = (c.commit as Record<string, unknown>) || {};
    const authorObj = (commit.author as Record<string, unknown>) || {};
    const rawMsg = typeof commit.message === "string" ? commit.message.split("\n")[0] : "";
    return {
      sha,
      shortSha: sha.slice(0, 7),
      message: sanitizeUntrustedText(rawMsg, 180),
      author: sanitizeUntrustedText(String(authorObj.name || "Unknown"), 80),
      date: typeof authorObj.date === "string" ? authorObj.date : new Date().toISOString(),
      url:
        typeof c.html_url === "string" && c.html_url.startsWith("https://github.com/")
          ? c.html_url
          : `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commit/${encodeURIComponent(sha)}`,
    };
  });
}

export async function compareCommits(
  owner: string,
  repo: string,
  base: string,
  head: string,
  token?: string
): Promise<GitHubCompareResult> {
  const safeRef = (r: string) => {
    const trimmed = r.trim();
    if (!/^[A-Za-z0-9._\-/]{1,80}$/.test(trimmed) || trimmed.includes("..")) {
      throw new Error("Invalid git ref or commit SHA.");
    }
    return encodeURIComponent(trimmed);
  };

  const baseEncoded = safeRef(base);
  const headEncoded = safeRef(head);
  const res = await fetch(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/compare/${baseEncoded}...${headEncoded}`,
    {
      headers: githubHeaders(token),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }
  );
  if (res.status === 404) {
    throw new Error("One or both commit refs were not found in the repository.");
  }
  if (res.status === 403 || res.status === 429) {
    throw new Error("GitHub API rate limit reached. Try again later or configure GITHUB_TOKEN.");
  }
  if (!res.ok) {
    throw new Error(`GitHub compare API error: HTTP ${res.status}`);
  }
  const data = await res.json();
  const commits: GitHubCommitSummary[] = Array.isArray(data.commits)
    ? data.commits.slice(0, 30).map((c: Record<string, unknown>) => {
        const sha = typeof c.sha === "string" ? c.sha : "";
        const commit = (c.commit as Record<string, unknown>) || {};
        const authorObj = (commit.author as Record<string, unknown>) || {};
        const rawMsg = typeof commit.message === "string" ? commit.message.split("\n")[0] : "";
        return {
          sha,
          shortSha: sha.slice(0, 7),
          message: sanitizeUntrustedText(rawMsg, 180),
          author: sanitizeUntrustedText(String(authorObj.name || "Unknown"), 80),
          date: typeof authorObj.date === "string" ? authorObj.date : new Date().toISOString(),
          url:
            typeof c.html_url === "string" && c.html_url.startsWith("https://github.com/")
              ? c.html_url
              : `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commit/${encodeURIComponent(sha)}`,
        };
      })
    : [];

  const files: GitHubCompareFile[] = Array.isArray(data.files)
    ? data.files
        .slice(0, 100)
        .filter((f: Record<string, unknown>) => typeof f.filename === "string" && isSafeRepoPath(f.filename))
        .map((f: Record<string, unknown>) => ({
          filename: String(f.filename),
          status: sanitizeUntrustedText(String(f.status || "modified"), 24),
          additions: Number(f.additions) || 0,
          deletions: Number(f.deletions) || 0,
          changes: Number(f.changes) || 0,
        }))
    : [];

  return {
    baseRef: base.trim(),
    headRef: head.trim(),
    aheadBy: Number(data.ahead_by) || 0,
    behindBy: Number(data.behind_by) || 0,
    totalCommits: Number(data.total_commits) || commits.length,
    commits,
    files,
  };
}

/**
 * Picks high-signal source files (routes, services, engines, auth, schemas)
 * so we spend API budget inspecting the most informative code.
 */
export function selectHighSignalFiles(files: SourceFile[], limit = 10): SourceFile[] {
  const scored = files
    .filter((f) => /\.(ts|tsx|js|jsx|py|go|rs|java|kt|prisma|sql)$/.test(f.path.toLowerCase()))
    .filter((f) => !/\.(test|spec|d)\.(ts|tsx|js|jsx)$/.test(f.path.toLowerCase()))
    .filter((f) => f.size > 80 && f.size < 120_000)
    .map((f) => {
      const p = f.path.toLowerCase();
      let priority = 0;
      if (/\/api\/|route\.(ts|js)$|routes\/|controller/.test(p)) priority += 5;
      if (/auth|security|crypto|rate.?limit|middleware/.test(p)) priority += 5;
      if (/engine|orchestrat|pipeline|service|worker|queue|cache/.test(p)) priority += 4;
      if (/schema\.prisma|\.sql$|models\//.test(p)) priority += 4;
      if (/ai|llm|openai|gemini|model|inference/.test(p)) priority += 4;
      if (/src\/lib\/|lib\/|core\//.test(p)) priority += 2;
      if (/page\.(tsx|jsx)$|layout\.(tsx|jsx)$/.test(p)) priority += 1;
      return { file: f, priority };
    })
    .sort((a, b) => b.priority - a.priority || b.file.size - a.file.size);

  return scored.slice(0, limit).map((s) => s.file);
}

function detectLanguage(path: string): string | null {
  const map: Record<string, string> = {
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".mjs": "JavaScript",
    ".cjs": "JavaScript",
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
    ".prisma": "Prisma",
    ".md": "Markdown",
    ".json": "JSON",
    ".yaml": "YAML",
    ".yml": "YAML",
    ".toml": "TOML",
    ".graphql": "GraphQL",
  };
  const ext = path.includes(".") ? "." + path.split(".").pop()!.toLowerCase() : "";
  return map[ext] || null;
}
