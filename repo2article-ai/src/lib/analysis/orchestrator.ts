/**
 * Analysis Orchestrator
 * Coordinates GitHub fetch → code intelligence → opportunity discovery → SEO metadata.
 * Includes commit SHA caching, accurate stage reporting, and globalThis-backed
 * in-memory storage (swappable for PostgreSQL via prisma/schema.prisma).
 */

import { generateId, normalizeGitHubUrl, parseGitHubUrl } from "../utils";
import {
  fetchFileContent,
  fetchFileTree,
  fetchReadme,
  fetchRepositoryMeta,
  selectHighSignalFiles,
} from "./github";
import { discoverOpportunitiesWithIntelligence } from "./opportunity-engine";
import { computeCrossRepoInsights } from "./cross-repo";
import type {
  AnalysisJob,
  AnalysisJobStatus,
  DashboardStats,
  Difficulty,
} from "../types";

// In-memory job store pinned to globalThis so Next.js API routes share state
const globalForJobs = globalThis as typeof globalThis & {
  __repo2articleJobs?: Map<string, AnalysisJob>;
};
const jobs = globalForJobs.__repo2articleJobs ?? new Map<string, AnalysisJob>();
globalForJobs.__repo2articleJobs = jobs;

export function getJob(id: string): AnalysisJob | undefined {
  return jobs.get(id);
}

export function deleteJob(id: string): boolean {
  return jobs.delete(id);
}

export function cancelJob(id: string): AnalysisJob | null {
  const job = jobs.get(id);
  if (!job) return null;
  if (job.status === "COMPLETED" || job.status === "FAILED") {
    return job;
  }
  job.status = "FAILED";
  job.error = "Analysis cancelled by user";
  job.progressStage = "Cancelled";
  job.completedAt = new Date().toISOString();
  jobs.set(id, { ...job });
  return jobs.get(id) || null;
}

function isCancelled(jobId: string): boolean {
  const j = jobs.get(jobId);
  return !j || j.progressStage === "Cancelled";
}

export function listJobs(): AnalysisJob[] {
  return Array.from(jobs.values()).sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );
}

export function getDashboardStats(): DashboardStats {
  const completed = listJobs().filter((j) => j.status === "COMPLETED");
  const uniqueRepos = new Set(
    completed.map((j) => (j.repositoryMeta?.fullName || j.repositoryUrl).toLowerCase())
  );

  // Deduplicate counted opportunities by latest completed job per repo
  const latestPerRepo = new Map<string, AnalysisJob>();
  for (const j of completed) {
    const k = (j.repositoryMeta?.fullName || j.repositoryUrl).toLowerCase();
    if (!latestPerRepo.has(k)) latestPerRepo.set(k, j);
  }
  const activeJobs = Array.from(latestPerRepo.values());
  const opportunities = activeJobs.flatMap((j) => j.opportunities);
  const verified = opportunities.filter(
    (o) => o.evidenceStatus === "IMPLEMENTED" || o.evidenceStatus === "PARTIALLY_IMPLEMENTED"
  );

  const difficultyBreakdown: Record<Difficulty, number> = {
    BEGINNER: 0,
    INTERMEDIATE: 0,
    ADVANCED: 0,
    EXPERT: 0,
  };
  const typeMap = new Map<string, number>();

  for (const opp of opportunities) {
    difficultyBreakdown[opp.difficulty] = (difficultyBreakdown[opp.difficulty] || 0) + 1;
    typeMap.set(opp.articleType, (typeMap.get(opp.articleType) || 0) + 1);
  }

  const typeBreakdown = Array.from(typeMap.entries())
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalRepositories: completed.length,
    totalUniqueRepositories: uniqueRepos.size,
    totalOpportunities: opportunities.length,
    verifiedOpportunities: verified.length,
    advancedArticles: verified.filter((o) => o.difficulty === "ADVANCED").length,
    expertArticles: verified.filter((o) => o.difficulty === "EXPERT").length,
    difficultyBreakdown,
    typeBreakdown,
    recentAnalyses: completed.slice(0, 6),
  };
}

export function getCrossRepoInsights() {
  return computeCrossRepoInsights(listJobs());
}

function findCachedJob(normalizedUrl: string, commitSha: string, mode: "live" | "demo"): AnalysisJob | undefined {
  return listJobs().find(
    (j) =>
      j.status === "COMPLETED" &&
      j.mode === mode &&
      j.commitSha === commitSha &&
      (normalizeGitHubUrl(j.repositoryUrl) || j.repositoryUrl).toLowerCase() === normalizedUrl.toLowerCase()
  );
}

function updateJob(
  job: AnalysisJob,
  status: AnalysisJobStatus,
  percent: number,
  stage: string
) {
  if (isCancelled(job.id)) {
    throw new Error("Analysis cancelled by user");
  }
  job.status = status;
  job.progressPercent = percent;
  job.progressStage = stage;
  job.stageLog = [...(job.stageLog || []), { stage, timestamp: new Date().toISOString() }];
  jobs.set(job.id, { ...job });
}

/**
 * Starts the 9-stage analysis pipeline asynchronously and returns the job record immediately.
 */
export async function runAnalysis(
  repositoryUrl: string,
  options?: {
    token?: string;
    mock?: boolean;
    forceReanalyze?: boolean;
    awaitCompletion?: boolean;
  }
): Promise<AnalysisJob> {
  const normalizedUrl = normalizeGitHubUrl(repositoryUrl) || repositoryUrl.trim();
  const mode: "live" | "demo" = options?.mock ? "demo" : "live";
  const jobId = generateId();

  const job: AnalysisJob = {
    id: jobId,
    repositoryUrl: normalizedUrl,
    status: "PENDING",
    progressStage: "Queued",
    progressPercent: 0,
    opportunities: [],
    startedAt: new Date().toISOString(),
    mode,
    stageLog: [{ stage: "Queued", timestamp: new Date().toISOString() }],
  };
  jobs.set(jobId, job);

  const runPromise = processAnalysis(jobId, normalizedUrl, options).catch((err) => {
    const j = jobs.get(jobId);
    if (j) {
      j.status = "FAILED";
      j.error = err instanceof Error ? err.message : String(err);
      j.progressStage = "Failed";
      j.completedAt = new Date().toISOString();
      jobs.set(jobId, { ...j });
    }
  });

  if (options?.awaitCompletion) {
    await runPromise;
    return jobs.get(jobId) || job;
  }

  return job;
}

async function processAnalysis(
  jobId: string,
  repositoryUrl: string,
  options?: { token?: string; mock?: boolean; forceReanalyze?: boolean }
) {
  const job = jobs.get(jobId)!;
  const parsed = parseGitHubUrl(repositoryUrl);
  if (!parsed) {
    throw new Error("Invalid GitHub repository URL. Expected https://github.com/owner/repo");
  }

  const mode: "live" | "demo" = options?.mock ? "demo" : "live";

  try {
    // Stage 1 — Connect
    updateJob(job, "CONNECTING", 10, "Connecting to GitHub");

    // Stage 2 — Metadata
    updateJob(job, "FETCHING_METADATA", 22, "Fetching repository metadata");
    let meta;
    let readme: string | null = null;
    let files: Awaited<ReturnType<typeof fetchFileTree>> = [];
    const keyContents: Record<string, string> = {};
    let totalRedacted = 0;

    if (mode === "demo") {
      await sleep(180);
      meta = mockMeta(repositoryUrl, parsed);
      readme = mockReadme(parsed.repo);
      files = mockFiles();
      keyContents["package.json"] = mockPackageJson();
      keyContents["src/lib/analysis/opportunity-engine.ts"] = mockEngineSource();
      keyContents["src/app/api/analyze/route.ts"] = mockRouteSource();
      keyContents["src/lib/security.ts"] = mockSecuritySource();
      keyContents["prisma/schema.prisma"] = mockPrismaSchema();

      updateJob(job, "SCANNING_FILES", 36, "Scanning project files (demo sample)");
      await sleep(160);
      updateJob(job, "ANALYZING_CODE", 50, "Analyzing source code (demo sample)");
      await sleep(160);
    } else {
      meta = await fetchRepositoryMeta(repositoryUrl, options?.token);
      job.repositoryMeta = meta;
      job.commitSha = meta.commitSha;

      // Commit-SHA cache check (avoids repeating expensive file fetches)
      if (!options?.forceReanalyze) {
        const cached = findCachedJob(repositoryUrl, meta.commitSha, "live");
        if (cached) {
          job.opportunities = cached.opportunities.map((o) => ({ ...o, id: generateId() }));
          job.intelligenceSummary = cached.intelligenceSummary;
          job.isCached = true;
          job.cachedFromJobId = cached.id;
          job.status = "COMPLETED";
          job.progressPercent = 100;
          job.progressStage = `Loaded cached analysis for commit ${meta.commitSha.slice(0, 7)}`;
          job.completedAt = new Date().toISOString();
          job.stageLog = [
            ...(job.stageLog || []),
            { stage: job.progressStage, timestamp: job.completedAt },
          ];
          jobs.set(jobId, { ...job });
          return;
        }
      }

      // Stage 3 — README + File Tree
      updateJob(job, "SCANNING_FILES", 36, "Scanning project files");
      const [readmeRes, tree] = await Promise.all([
        fetchReadme(parsed.owner, parsed.repo, options?.token),
        fetchFileTree(parsed.owner, parsed.repo, meta.defaultBranch, options?.token),
      ]);
      readme = readmeRes.content;
      totalRedacted += readmeRes.redactedCount;
      files = tree;

      // Stage 4 — Source Code Fetch
      updateJob(job, "ANALYZING_CODE", 52, "Analyzing source code");
      const manifestPaths = [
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
      ].filter((p) => files.some((f) => f.path.toLowerCase() === p.toLowerCase()));

      const sourceCandidates = selectHighSignalFiles(files, 8).map((f) => f.path);
      const uniquePaths = Array.from(new Set([...manifestPaths, ...sourceCandidates])).slice(0, 14);

      const fetched = await Promise.all(
        uniquePaths.map(async (p) => {
          const res = await fetchFileContent(parsed.owner, parsed.repo, p, options?.token);
          return { path: p, res };
        })
      );

      for (const item of fetched) {
        if (item.res.content) {
          keyContents[item.path] = item.res.content;
          totalRedacted += item.res.redactedCount;
        }
      }
    }

    job.repositoryMeta = meta;
    job.commitSha = meta.commitSha;

    // Stage 5 — Identify technical implementations (static code intelligence)
    updateJob(job, "IDENTIFYING_IMPLEMENTATIONS", 64, "Identifying technical implementations");
    const discovery = discoverOpportunitiesWithIntelligence({
      meta,
      files,
      readme,
      keyContents,
      secretsRedacted: totalRedacted,
    });

    // Stage 6 — Opportunity discovery
    updateJob(job, "DISCOVERING_OPPORTUNITIES", 76, "Discovering article opportunities");
    if (mode === "demo") await sleep(120);

    // Stage 7 — SEO keyword research
    updateJob(job, "RESEARCHING_SEO", 86, "Researching SEO keywords");
    if (mode === "demo") await sleep(100);

    // Stage 8 — Difficulty & type classification
    updateJob(job, "CLASSIFYING", 94, "Classifying article difficulty");
    if (mode === "demo") await sleep(100);

    // Stage 9 — Complete
    job.opportunities = discovery.opportunities;
    job.intelligenceSummary = discovery.intelligenceSummary;
    job.status = "COMPLETED";
    job.progressPercent = 100;
    job.progressStage = "Analysis complete";
    job.completedAt = new Date().toISOString();
    job.stageLog = [
      ...(job.stageLog || []),
      { stage: "Generating final report", timestamp: job.completedAt },
    ];
    jobs.set(jobId, { ...job });
  } catch (err) {
    job.status = "FAILED";
    job.error = err instanceof Error ? err.message : String(err);
    job.progressStage = "Failed";
    job.completedAt = new Date().toISOString();
    jobs.set(jobId, { ...job });
    throw err;
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

// ─── Sample Demo Repository (explicitly labeled when user chooses demo) ────

function mockMeta(url: string, parsed: { owner: string; repo: string }) {
  return {
    id: "demo-sample",
    name: parsed.repo,
    fullName: `${parsed.owner}/${parsed.repo}`,
    url,
    description:
      "Developer content intelligence platform that analyzes GitHub repositories and surfaces evidence-backed technical article opportunities.",
    defaultBranch: "main",
    language: "TypeScript",
    languages: { TypeScript: 85000, JavaScript: 12000, CSS: 3000 },
    stars: 42,
    forks: 5,
    topics: ["developer-tools", "static-analysis", "seo", "nextjs", "typescript"],
    license: "MIT",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    commitSha: "demo123abc456",
    isPrivate: false,
  };
}

function mockReadme(name: string) {
  return `# ${name}

Turn GitHub repositories into technical content opportunities.

## Features
- Repository analysis
- Static code intelligence
- Evidence-based article recommendations
- GraphQL API support (planned evaluation)

## Roadmap
- Automated WordPress and Medium publishing
- Scheduled weekly re-analysis
`;
}

function mockFiles() {
  return [
    { path: "package.json", language: "JSON", size: 1200 },
    { path: "tsconfig.json", language: "JSON", size: 600 },
    { path: "src/app/page.tsx", language: "TypeScript", size: 4000 },
    { path: "src/app/api/analyze/route.ts", language: "TypeScript", size: 2500 },
    { path: "src/lib/analysis/github.ts", language: "TypeScript", size: 5000 },
    { path: "src/lib/analysis/code-intelligence.ts", language: "TypeScript", size: 8000 },
    { path: "src/lib/analysis/opportunity-engine.ts", language: "TypeScript", size: 12000 },
    { path: "src/lib/security.ts", language: "TypeScript", size: 3200 },
    { path: "src/lib/types.ts", language: "TypeScript", size: 3000 },
    { path: "prisma/schema.prisma", language: "Prisma", size: 2000 },
    { path: "Dockerfile", language: null, size: 800 },
    { path: ".github/workflows/ci.yml", language: "YAML", size: 600 },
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
      prisma: "^5.0.0",
      "@prisma/client": "^5.0.0",
    },
    devDependencies: {
      typescript: "^5",
      vitest: "^1.0.0",
    },
  });
}

function mockEngineSource() {
  return `export function discoverOpportunitiesWithIntelligence(ctx: unknown) {
  return { opportunities: [], intelligenceSummary: {} };
}`;
}

function mockRouteSource() {
  return `export async function POST(req: Request) {
  return new Response(JSON.stringify({ ok: true }));
}`;
}

function mockSecuritySource() {
  return `export function redactSecrets(input: string) { return { content: input, redactedCount: 0 }; }
export function checkRateLimit(key: string) { return { allowed: true, retryAfterMs: 0 }; }`;
}

function mockPrismaSchema() {
  return `model Repository {
  id String @id @default(cuid())
}
model AnalysisJob {
  id String @id @default(cuid())
}
model ArticleOpportunity {
  id String @id @default(cuid())
}`;
}
