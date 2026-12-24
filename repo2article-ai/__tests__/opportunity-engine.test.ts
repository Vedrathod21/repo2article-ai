/**
 * Opportunity engine tests — verifies evidence-based discovery.
 */

import { discoverOpportunities } from "../src/lib/analysis/opportunity-engine";
import type { RepositoryMeta, SourceFile } from "../src/lib/types";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

const meta: RepositoryMeta = {
  id: "1",
  name: "demo-app",
  fullName: "test/demo-app",
  url: "https://github.com/test/demo-app",
  description: "A Next.js TypeScript application with authentication and Prisma",
  defaultBranch: "main",
  language: "TypeScript",
  languages: { TypeScript: 10000 },
  stars: 10,
  forks: 1,
  topics: ["nextjs"],
  license: "MIT",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  commitSha: "abc",
  isPrivate: false,
};

const files: SourceFile[] = [
  { path: "package.json", language: "JSON", size: 500 },
  { path: "tsconfig.json", language: "JSON", size: 200 },
  { path: "src/app/api/route.ts", language: "TypeScript", size: 1000 },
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
};

const ops = discoverOpportunities({
  meta,
  files,
  readme: "# Demo App\nNext.js with auth and Prisma",
  keyContents,
});

assert(ops.length >= 3, `expected >= 3 opportunities, got ${ops.length}`);
assert(
  ops.every((o) => o.title && o.primaryKeyword && o.articleType && o.difficulty),
  "all opportunities have required fields"
);
assert(
  ops.every((o) => ["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXPERT"].includes(o.difficulty)),
  "valid difficulty"
);
assert(
  ops.some((o) => o.evidenceStatus === "IMPLEMENTED"),
  "at least one IMPLEMENTED"
);
assert(
  ops.every((o) => Array.isArray(o.evidence)),
  "evidence arrays present"
);

// Empty-ish repo should still produce case study if description exists
const minimal = discoverOpportunities({
  meta: { ...meta, description: "Simple hello world application for testing" },
  files: [{ path: "README.md", language: "Markdown", size: 100 }],
  readme: "Hello",
  keyContents: {},
});
assert(minimal.length >= 1, "case study for described repo");

console.log(`✓ opportunity-engine tests passed (${ops.length} opportunities found)`);
