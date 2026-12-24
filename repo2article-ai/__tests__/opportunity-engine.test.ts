/**
 * Opportunity engine, code intelligence, and multi-repo tests.
 */

import { discoverOpportunitiesWithIntelligence } from "../src/lib/analysis/opportunity-engine";
import { computeCrossRepoInsights, compareAnalysisJobs } from "../src/lib/analysis/cross-repo";
import type { AnalysisJob, RepositoryMeta, SourceFile } from "../src/lib/types";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

const meta: RepositoryMeta = {
  id: "1",
  name: "demo-app",
  fullName: "test/demo-app",
  url: "https://github.com/test/demo-app",
  description: "A Next.js TypeScript application with authentication, Prisma, and REST APIs",
  defaultBranch: "main",
  language: "TypeScript",
  languages: { TypeScript: 10000 },
  stars: 10,
  forks: 1,
  topics: ["nextjs"],
  license: "MIT",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  commitSha: "abc1234",
  isPrivate: false,
};

const files: SourceFile[] = [
  { path: "package.json", language: "JSON", size: 500 },
  { path: "tsconfig.json", language: "JSON", size: 200 },
  { path: "src/app/api/items/route.ts", language: "TypeScript", size: 1000 },
  { path: "src/lib/auth.ts", language: "TypeScript", size: 800 },
  { path: "prisma/schema.prisma", language: "Prisma", size: 600 },
  { path: "Dockerfile", language: null, size: 300 },
  { path: "__tests__/app.test.ts", language: "TypeScript", size: 400 },
];

const keyContents = {
  "package.json": JSON.stringify({
    dependencies: {
      next: "14",
      "next-auth": "4",
      "@prisma/client": "5",
      zod: "3",
    },
  }),
  "src/app/api/items/route.ts": `export async function GET() { return new Response("ok"); }`,
  "src/lib/auth.ts": `export function verifyToken(t: string) { return Boolean(t); }`,
  "prisma/schema.prisma": `model User {\n  id String @id\n}\nmodel Item {\n  id String @id\n}`,
};

const readme = `# Demo App
Built with Next.js, Prisma, and GraphQL API.

## Roadmap
- Add multi-region Kubernetes cluster
`;

const result = discoverOpportunitiesWithIntelligence({
  meta,
  files,
  readme,
  keyContents,
});

const ops = result.opportunities;
const summary = result.intelligenceSummary;

assert(ops.length >= 4, `expected >= 4 opportunities, got ${ops.length}`);
assert(
  ops.every((o) => o.title && o.primaryKeyword && o.articleType && o.difficulty),
  "all opportunities have required fields"
);
assert(
  ops.every((o) => ["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXPERT"].includes(o.difficulty)),
  "valid difficulty enum"
);
assert(
  summary.endpointsDetected.some((e) => e.method === "GET"),
  "detected Next.js GET route handler"
);
assert(
  summary.symbolsExtracted.some((s) => s.name === "verifyToken"),
  "extracted verifyToken symbol"
);
assert(
  summary.symbolsExtracted.some((s) => s.name === "User"),
  "extracted Prisma User model"
);
// GraphQL is mentioned ONLY in README, never in source — must be flagged documentedOnly!
assert(
  summary.documentedOnlyMentions.some((m) => m.toLowerCase().includes("graphql")),
  "GraphQL flagged as README-only mention"
);
assert(
  ops.some((o) => o.evidenceStatus === "DOCUMENTED_ONLY"),
  "README-only claim separated as DOCUMENTED_ONLY"
);
assert(
  ops.some((o) => o.evidenceStatus === "PLANNED"),
  "roadmap item separated as PLANNED"
);
assert(
  ops.every((o) => o.seoResearch?.metricSource === "estimated" && o.seoResearch.searchVolume === null),
  "never fabricates numeric search volume"
);

// Cross-repo intelligence & version diff
const jobA: AnalysisJob = {
  id: "job-a",
  repositoryUrl: "https://github.com/test/demo-app",
  repositoryMeta: meta,
  status: "COMPLETED",
  progressStage: "Analysis complete",
  progressPercent: 100,
  opportunities: ops,
  intelligenceSummary: summary,
  startedAt: new Date().toISOString(),
  commitSha: "aaa1111",
};
const jobB: AnalysisJob = {
  id: "job-b",
  repositoryUrl: "https://github.com/test/second-app",
  repositoryMeta: { ...meta, id: "2", name: "second-app", fullName: "test/second-app", url: "https://github.com/test/second-app" },
  status: "COMPLETED",
  progressStage: "Analysis complete",
  progressPercent: 100,
  opportunities: ops.slice(0, 3),
  intelligenceSummary: summary,
  startedAt: new Date().toISOString(),
  commitSha: "bbb2222",
};

const insights = computeCrossRepoInsights([jobA, jobB]);
assert(insights.length >= 2, `expected cross-repo insights, got ${insights.length}`);
assert(insights.some((i) => i.kind === "overlapping_topic"), "detected overlapping topics");

const diff = compareAnalysisJobs(jobB, jobA);
assert(diff.added.length === ops.length - 3, "diff added count matches");
assert(diff.unchanged.length === 3, "diff unchanged count matches");

console.log(`✓ opportunity-engine, code-intelligence & cross-repo tests passed (${ops.length} opportunities, ${insights.length} cross-repo insights)`);
