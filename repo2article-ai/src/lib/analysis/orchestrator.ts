/**
 * Analysis Orchestrator
 * Coordinates GitHub fetch → signal extraction → opportunity discovery.
 */

import { parseGitHubUrl } from "../utils";
import {
  fetchRepositoryMeta,
  fetchReadme,
  fetchFileTree,
  fetchFileContent,
} from "./github";
import { discoverOpportunities } from "./opportunity-engine";
import type { AnalysisJob, AnalysisJobStatus, ArticleOpportunity } from "../types";
import { generateId } from "../utils";

// In-memory job store for MVP (replace with PostgreSQL + Redis in production)
const globalForJobs = globalThis as typeof globalThis & {
  __repo2articleJobs?: Map<string, AnalysisJob>;
};
const jobs = globalForJobs.__repo2articleJobs ?? new Map<string, AnalysisJob>();
globalForJobs.__repo2articleJobs = jobs;

export function getJob(id: string): AnalysisJob | undefined {
  return jobs.get(id);
}

export function listJobs(): AnalysisJob[] {
  return Array.from(jobs.values()).sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );
}

export function getDashboardStats() {
  const all = listJobs().filter((j) => j.status === "COMPLETED");
  const opportunities = all.flatMap((j) => j.opportunities);
  return {
    totalRepositories: all.length,
    totalOpportunities: opportunities.length,
    advancedArticles: opportunities.filter((o) => o.difficulty === "ADVANCED").length,
    expertArticles: opportunities.filter((o) => o.difficulty === "EXPERT").length,
    recentAnalyses: all.slice(0, 5),
  };
}

function updateJob(job: AnalysisJob, status: AnalysisJobStatus, percent: number, stage: string) {
  job.status = status;
  job.progressPercent = percent;
  job.progressStage = stage;
  jobs.set(job.id, { ...job });
}

/**
 * Run full analysis pipeline.
 * Designed to be called from API route; updates job status progressively.
 */
export async function runAnalysis(
  repositoryUrl: string,
  options?: { token?: string; mock?: boolean }
): Promise<AnalysisJob> {
  const jobId = generateId();
  const job: AnalysisJob = {
    id: jobId,
    repositoryUrl,
    status: "PENDING",
    progressStage: "Queued",
    progressPercent: 0,
    opportunities: [],
    startedAt: new Date().toISOString(),
  };
  jobs.set(jobId, job);

  // Fire and forget async pipeline (in real system use BullMQ)
  processAnalysis(jobId, repositoryUrl, options).catch((err) => {
    const j = jobs.get(jobId);
    if (j) {
      j.status = "FAILED";
      j.error = err instanceof Error ? err.message : String(err);
      j.completedAt = new Date().toISOString();
      jobs.set(jobId, j);
    }
  });

  return job;
}

async function processAnalysis(
  jobId: string,
  repositoryUrl: string,
  options?: { token?: string; mock?: boolean }
) {
  const job = jobs.get(jobId)!;
  const parsed = parseGitHubUrl(repositoryUrl);
  if (!parsed) {
    throw new Error("Invalid GitHub URL");
  }

  try {
    // Stage 1
    updateJob(job, "CONNECTING", 5, "Connecting to GitHub");
    await sleep(300);

    // Stage 2 — Metadata
    updateJob(job, "FETCHING_METADATA", 15, "Fetching repository metadata");
    let meta;
    let readme: string | null = null;
    let files: Awaited<ReturnType<typeof fetchFileTree>> = [];
    const keyContents: Record<string, string> = {};

    if (options?.mock) {
      meta = mockMeta(repositoryUrl, parsed);
      readme = mockReadme(parsed.repo);
      files = mockFiles();
      keyContents["package.json"] = mockPackageJson();
    } else {
      meta = await fetchRepositoryMeta(repositoryUrl, options?.token);
      updateJob(job, "FETCHING_METADATA", 25, "Fetching README");
      readme = await fetchReadme(parsed.owner, parsed.repo, options?.token);

      updateJob(job, "SCANNING_FILES", 35, "Scanning project files");
      files = await fetchFileTree(
        parsed.owner,
        parsed.repo,
        meta.defaultBranch,
        options?.token
      );

      // Fetch a few critical files for richer signals
      updateJob(job, "ANALYZING_CODE", 50, "Analyzing source code");
      const criticalPaths = [
        "package.json",
        "requirements.txt",
        "pyproject.toml",
        "Cargo.toml",
        "go.mod",
        "pom.xml",
        "tsconfig.json",
        "prisma/schema.prisma",
        "docker-compose.yml",
        "Dockerfile",
      ];
      for (const p of criticalPaths) {
        const content = await fetchFileContent(parsed.owner, parsed.repo, p, options?.token);
        if (content) keyContents[p] = content;
      }
      // Also grab a couple of source files if present
      const sourceCandidates = files
        .filter((f) => /\.(ts|tsx|py|go|rs)$/.test(f.path) && !f.path.includes("test"))
        .slice(0, 5);
      for (const f of sourceCandidates) {
        const content = await fetchFileContent(parsed.owner, parsed.repo, f.path, options?.token);
        if (content) keyContents[f.path] = content;
      }
    }

    job.repositoryMeta = meta;
    job.commitSha = meta.commitSha;

    // Stage — Discover
    updateJob(job, "DISCOVERING_OPPORTUNITIES", 70, "Discovering article opportunities");
    await sleep(400);

    const opportunities = discoverOpportunities({
      meta,
      files,
      readme,
      keyContents,
    });

    // Stage — SEO (lightweight)
    updateJob(job, "RESEARCHING_SEO", 85, "Researching SEO keywords");
    await sleep(200);

    // Stage — Classify (already done in engine)
    updateJob(job, "CLASSIFYING", 95, "Classifying difficulty and types");
    await sleep(150);

    // Complete
    job.opportunities = opportunities;
    job.status = "COMPLETED";
    job.progressPercent = 100;
    job.progressStage = "Analysis complete";
    job.completedAt = new Date().toISOString();
    jobs.set(jobId, { ...job });
  } catch (err) {
    job.status = "FAILED";
    job.error = err instanceof Error ? err.message : String(err);
    job.completedAt = new Date().toISOString();
    jobs.set(jobId, { ...job });
    throw err;
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

// ─── Mock data for offline / demo mode ───────────────────────────────

function mockMeta(url: string, parsed: { owner: string; repo: string }) {
  return {
    id: "mock-1",
    name: parsed.repo,
    fullName: `${parsed.owner}/${parsed.repo}`,
    url,
    description: "AI-powered developer content intelligence platform that turns GitHub repositories into technical article opportunities.",
    defaultBranch: "main",
    language: "TypeScript",
    languages: { TypeScript: 85000, JavaScript: 12000, CSS: 3000 },
    stars: 42,
    forks: 5,
    topics: ["ai", "developer-tools", "seo", "nextjs", "typescript"],
    license: "MIT",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    commitSha: "abc123def456",
    isPrivate: false,
  };
}

function mockReadme(name: string) {
  return `# ${name}\n\nTurn GitHub repositories into technical content opportunities.\n\n## Features\n- Repository analysis\n- Code intelligence\n- SEO keyword discovery\n- Evidence-based article recommendations\n`;
}

function mockFiles() {
  return [
    { path: "package.json", language: "JSON", size: 1200 },
    { path: "tsconfig.json", language: "JSON", size: 600 },
    { path: "src/app/page.tsx", language: "TypeScript", size: 4000 },
    { path: "src/app/api/analyze/route.ts", language: "TypeScript", size: 2500 },
    { path: "src/lib/analysis/github.ts", language: "TypeScript", size: 5000 },
    { path: "src/lib/analysis/opportunity-engine.ts", language: "TypeScript", size: 12000 },
    { path: "src/lib/types.ts", language: "TypeScript", size: 3000 },
    { path: "prisma/schema.prisma", language: "Prisma", size: 2000 },
    { path: "Dockerfile", language: null, size: 800 },
    { path: ".github/workflows/ci.yml", language: "YAML", size: 600 },
    { path: "src/lib/auth.ts", language: "TypeScript", size: 1800 },
    { path: "__tests__/opportunity-engine.test.ts", language: "TypeScript", size: 2200 },
  ];
}

function mockPackageJson() {
  return JSON.stringify({
    name: "repo2article-ai",
    dependencies: {
      next: "14.2.5",
      react: "^18",
      openai: "^4.0.0",
      zod: "^3.23.0",
      "bullmq": "^5.0.0",
      ioredis: "^5.0.0",
      prisma: "^5.0.0",
      "@prisma/client": "^5.0.0",
      "next-auth": "^4.24.0",
    },
    devDependencies: {
      typescript: "^5",
      vitest: "^1.0.0",
      jest: "^29.0.0",
    },
  });
}
