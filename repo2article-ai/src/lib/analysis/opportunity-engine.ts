/**
 * Technical Opportunity Discovery Engine
 * Evidence-grounded article opportunity generation.
 *
 * In production this would call an LLM with structured JSON schema.
 * Here we implement a high-quality rule + pattern engine that works
 * offline for demo/test and can be swapped for LLM later.
 */

import type {
  ArticleOpportunity,
  ArticleType,
  Difficulty,
  EvidenceStatus,
  ImplementationEvidence,
  RepositoryMeta,
  SourceFile,
} from "../types";
import { generateId } from "../utils";

interface AnalysisContext {
  meta: RepositoryMeta;
  files: SourceFile[];
  readme: string | null;
  keyContents: Record<string, string>; // path -> content
}

const ARTICLE_TYPES: ArticleType[] = [
  "Technical Tutorial",
  "Architecture Deep Dive",
  "Engineering Case Study",
  "Implementation Guide",
  "Performance Optimization",
  "AI/ML Engineering",
  "System Design",
  "Research & Experimentation",
  "Security Engineering",
  "Developer Experience",
  "Comparative Technical Analysis",
  "Troubleshooting & Lessons Learned",
];

/**
 * Main discovery entry point.
 * Returns 0–15 opportunities based on real signals in the repository.
 */
export function discoverOpportunities(ctx: AnalysisContext): ArticleOpportunity[] {
  const signals = extractSignals(ctx);
  const opportunities: ArticleOpportunity[] = [];

  // 1. Language / stack tutorials
  if (signals.hasTypeScript && signals.hasNext) {
    opportunities.push(
      makeOpportunity({
        title: `Building a Production Next.js + TypeScript Application Architecture`,
        primaryKeyword: "next.js typescript architecture",
        secondaryKeywords: ["next.js app router", "typescript project structure", "next.js best practices"],
        articleType: "Architecture Deep Dive",
        difficulty: "INTERMEDIATE",
        searchIntent: "Learn how to structure scalable Next.js TypeScript applications",
        technicalSummary:
          "The repository demonstrates a structured Next.js App Router project with TypeScript, modular lib/ folders, and typed domain models.",
        evidenceStatus: "IMPLEMENTED",
        confidence: 0.88,
        evidence: collectEvidence(ctx, ["package.json", "tsconfig.json", "src/", "app/"]),
        scores: score(0.85, 0.9, 0.75, 0.7, 0.9),
      })
    );
  }

  if (signals.hasPython && signals.hasML) {
    opportunities.push(
      makeOpportunity({
        title: `Implementing Lightweight ML Pipelines in Python Without Heavy Frameworks`,
        primaryKeyword: "python lightweight ml pipeline",
        secondaryKeywords: ["scikit-learn pipeline", "mlops basics", "python model serving"],
        articleType: "AI/ML Engineering",
        difficulty: "INTERMEDIATE",
        searchIntent: "Build and structure practical ML pipelines in pure Python",
        technicalSummary:
          "Repository contains Python modules and dependency signals consistent with machine-learning workflows.",
        evidenceStatus: signals.hasMLConfig ? "IMPLEMENTED" : "PARTIALLY_IMPLEMENTED",
        confidence: 0.78,
        evidence: collectEvidence(ctx, [".py", "requirements.txt", "pyproject.toml", "models/"]),
        scores: score(0.8, 0.7, 0.8, 0.75, 0.85),
      })
    );
  }

  // 2. Auth / security
  if (signals.hasAuth) {
    opportunities.push(
      makeOpportunity({
        title: `Designing Secure Authentication Flows with OAuth and Token Management`,
        primaryKeyword: "oauth authentication best practices",
        secondaryKeywords: ["jwt secure storage", "oauth2 flow", "github oauth integration"],
        articleType: "Security Engineering",
        difficulty: "ADVANCED",
        searchIntent: "Implement production-grade OAuth authentication correctly",
        technicalSummary:
          "Code and configuration indicate authentication, token handling, or OAuth integration patterns.",
        evidenceStatus: "IMPLEMENTED",
        confidence: 0.82,
        evidence: collectEvidence(ctx, ["auth", "oauth", "jwt", "session", "middleware"]),
        scores: score(0.9, 0.8, 0.85, 0.7, 0.9),
      })
    );
  }

  // 3. API / backend
  if (signals.hasApiRoutes || signals.hasExpress || signals.hasFastAPI) {
    opportunities.push(
      makeOpportunity({
        title: `Designing Clean REST API Architecture with Validation and Error Handling`,
        primaryKeyword: "rest api design typescript",
        secondaryKeywords: ["api error handling", "zod validation", "api route structure"],
        articleType: "System Design",
        difficulty: "INTERMEDIATE",
        searchIntent: "Structure maintainable REST APIs with strong typing and validation",
        technicalSummary:
          "Repository contains API route handlers, validation schemas, or backend framework signals.",
        evidenceStatus: "IMPLEMENTED",
        confidence: 0.85,
        evidence: collectEvidence(ctx, ["api/", "routes/", "zod", "express", "fastapi"]),
        scores: score(0.85, 0.85, 0.8, 0.65, 0.85),
      })
    );
  }

  // 4. Database / data layer
  if (signals.hasPrisma || signals.hasSQL || signals.hasORM) {
    opportunities.push(
      makeOpportunity({
        title: `Modeling Domain Data with Prisma and Type-Safe Database Access`,
        primaryKeyword: "prisma schema design",
        secondaryKeywords: ["typescript orm", "database migrations", "prisma best practices"],
        articleType: "Implementation Guide",
        difficulty: "INTERMEDIATE",
        searchIntent: "Design maintainable database schemas and type-safe queries",
        technicalSummary:
          "Evidence of ORM schemas, SQL files, or database configuration was found.",
        evidenceStatus: "IMPLEMENTED",
        confidence: 0.86,
        evidence: collectEvidence(ctx, ["prisma", "schema.prisma", ".sql", "drizzle", "typeorm"]),
        scores: score(0.8, 0.9, 0.75, 0.6, 0.85),
      })
    );
  }

  // 5. Background jobs / queues
  if (signals.hasQueue) {
    opportunities.push(
      makeOpportunity({
        title: `Building Reliable Background Job Processing with Queues`,
        primaryKeyword: "background job queue nodejs",
        secondaryKeywords: ["bullmq", "redis queue", "async job processing"],
        articleType: "Architecture Deep Dive",
        difficulty: "ADVANCED",
        searchIntent: "Implement durable background processing and job reliability",
        technicalSummary:
          "Queue / worker / Redis signals indicate asynchronous job processing architecture.",
        evidenceStatus: "IMPLEMENTED",
        confidence: 0.8,
        evidence: collectEvidence(ctx, ["bull", "queue", "worker", "redis", "job"]),
        scores: score(0.85, 0.8, 0.7, 0.75, 0.8),
      })
    );
  }

  // 6. Testing
  if (signals.hasTests) {
    opportunities.push(
      makeOpportunity({
        title: `Writing Effective Integration and Unit Tests for Modern Web Apps`,
        primaryKeyword: "typescript testing best practices",
        secondaryKeywords: ["jest testing", "vitest", "integration tests", "test architecture"],
        articleType: "Developer Experience",
        difficulty: "INTERMEDIATE",
        searchIntent: "Improve test strategy and coverage for TypeScript projects",
        technicalSummary:
          "Test directories, test frameworks, or test files are present in the repository.",
        evidenceStatus: "IMPLEMENTED",
        confidence: 0.83,
        evidence: collectEvidence(ctx, ["test", "spec", "__tests__", "vitest", "jest"]),
        scores: score(0.75, 0.85, 0.7, 0.55, 0.8),
      })
    );
  }

  // 7. Docker / deployment
  if (signals.hasDocker || signals.hasCI) {
    opportunities.push(
      makeOpportunity({
        title: `Containerizing and Deploying Node.js Applications with Docker`,
        primaryKeyword: "docker nodejs production",
        secondaryKeywords: ["dockerfile best practices", "docker compose", "ci cd docker"],
        articleType: "Implementation Guide",
        difficulty: "INTERMEDIATE",
        searchIntent: "Ship Node applications reliably with containers and CI",
        technicalSummary:
          "Dockerfile, docker-compose, or CI configuration files indicate deployment engineering.",
        evidenceStatus: "IMPLEMENTED",
        confidence: 0.84,
        evidence: collectEvidence(ctx, ["Dockerfile", "docker-compose", ".github/workflows", "ci"]),
        scores: score(0.8, 0.85, 0.75, 0.6, 0.8),
      })
    );
  }

  // 8. AI / LLM specific
  if (signals.hasLLM || signals.hasOpenAI) {
    opportunities.push(
      makeOpportunity({
        title: `Building Evidence-Grounded LLM Applications with Structured Outputs`,
        primaryKeyword: "llm structured output",
        secondaryKeywords: ["openai function calling", "rag architecture", "prompt engineering production"],
        articleType: "AI/ML Engineering",
        difficulty: "ADVANCED",
        searchIntent: "Design reliable LLM features that avoid hallucination",
        technicalSummary:
          "LLM / OpenAI / AI SDK usage patterns were detected in dependencies or source.",
        evidenceStatus: "IMPLEMENTED",
        confidence: 0.87,
        evidence: collectEvidence(ctx, ["openai", "langchain", "ai/", "llm", "prompt"]),
        scores: score(0.9, 0.85, 0.9, 0.8, 0.95),
      })
    );
  }

  // 9. Security hardening
  if (signals.hasSecuritySignals) {
    opportunities.push(
      makeOpportunity({
        title: `Hardening Web Applications: Secrets, Rate Limits, and Input Validation`,
        primaryKeyword: "web application security hardening",
        secondaryKeywords: ["rate limiting", "secret management", "input validation", "ssrf protection"],
        articleType: "Security Engineering",
        difficulty: "ADVANCED",
        searchIntent: "Apply practical security controls to production web apps",
        technicalSummary:
          "Security-related patterns (rate limiting, validation, encryption, headers) appear in the codebase.",
        evidenceStatus: "IMPLEMENTED",
        confidence: 0.79,
        evidence: collectEvidence(ctx, ["rate", "limit", "helmet", "csrf", "encrypt", "sanitize"]),
        scores: score(0.9, 0.75, 0.8, 0.7, 0.85),
      })
    );
  }

  // 10. Performance
  if (signals.hasCaching || signals.hasPerf) {
    opportunities.push(
      makeOpportunity({
        title: `Caching Strategies and Performance Optimization for API-Heavy Apps`,
        primaryKeyword: "api caching strategies",
        secondaryKeywords: ["redis cache", "http caching", "performance optimization nodejs"],
        articleType: "Performance Optimization",
        difficulty: "ADVANCED",
        searchIntent: "Reduce latency and cost with effective caching layers",
        technicalSummary:
          "Caching, memoization, or performance-related configuration was identified.",
        evidenceStatus: "IMPLEMENTED",
        confidence: 0.76,
        evidence: collectEvidence(ctx, ["cache", "redis", "memo", "performance", "cdn"]),
        scores: score(0.85, 0.7, 0.75, 0.65, 0.8),
      })
    );
  }

  // 11. Monorepo / tooling
  if (signals.hasMonorepo) {
    opportunities.push(
      makeOpportunity({
        title: `Structuring a Maintainable TypeScript Monorepo`,
        primaryKeyword: "typescript monorepo structure",
        secondaryKeywords: ["turborepo", "pnpm workspace", "shared packages"],
        articleType: "Architecture Deep Dive",
        difficulty: "ADVANCED",
        searchIntent: "Organize multiple packages in a single TypeScript repository",
        technicalSummary:
          "Workspace / monorepo configuration files indicate multi-package architecture.",
        evidenceStatus: "IMPLEMENTED",
        confidence: 0.81,
        evidence: collectEvidence(ctx, ["pnpm-workspace", "turbo.json", "lerna", "packages/"]),
        scores: score(0.85, 0.8, 0.7, 0.7, 0.8),
      })
    );
  }

  // 12. Offline / PWA signals
  if (signals.hasOffline) {
    opportunities.push(
      makeOpportunity({
        title: `Designing Offline-First Application Architecture`,
        primaryKeyword: "offline first architecture",
        secondaryKeywords: ["service worker", "indexeddb", "pwa offline", "sync strategies"],
        articleType: "System Design",
        difficulty: "ADVANCED",
        searchIntent: "Build applications that work reliably without continuous connectivity",
        technicalSummary:
          "Service worker, IndexedDB, or offline-related patterns were found.",
        evidenceStatus: "PARTIALLY_IMPLEMENTED",
        confidence: 0.72,
        evidence: collectEvidence(ctx, ["service-worker", "sw.js", "indexeddb", "offline", "pwa"]),
        scores: score(0.9, 0.65, 0.8, 0.85, 0.9),
      })
    );
  }

  // Always try to surface a project-specific "case study" if we have a clear description
  if (ctx.meta.description && ctx.meta.description.length > 20) {
    const name = ctx.meta.name;
    opportunities.push(
      makeOpportunity({
        title: `Engineering Case Study: Building ${name}`,
        primaryKeyword: `${name.toLowerCase()} architecture case study`,
        secondaryKeywords: [
          `${ctx.meta.language || "software"} project architecture`,
          "open source case study",
          "engineering decisions",
        ],
        articleType: "Engineering Case Study",
        difficulty: deriveDifficulty(signals),
        searchIntent: `Understand the engineering decisions behind ${name}`,
        technicalSummary: `Case study opportunity derived from repository purpose: "${ctx.meta.description}". Focus on architecture, trade-offs, and implementation lessons.`,
        evidenceStatus: "IMPLEMENTED",
        confidence: 0.7,
        evidence: [
          {
            filePath: "README.md",
            evidenceType: "docs",
            explanation: "Repository description and README provide the product context for a case study.",
            confidence: 0.8,
          },
        ],
        scores: score(0.75, 0.6, 0.55, 0.9, 0.95),
      })
    );
  }

  // Deduplicate by primary keyword similarity and limit
  const unique = dedupe(opportunities);
  return unique.slice(0, 15);
}

// ─── Helpers ───────────────────────────────────────────────────────────

function makeOpportunity(
  partial: Omit<ArticleOpportunity, "id" | "suggestedOutline">
): ArticleOpportunity {
  return {
    id: generateId(),
    ...partial,
    suggestedOutline: [
      "Introduction & Problem Context",
      "Architecture Overview",
      "Key Implementation Details",
      "Trade-offs & Lessons Learned",
      "Conclusion & Next Steps",
    ],
  };
}

function score(
  technicalValue: number,
  implementationEvidence: number,
  seoOpportunity: number,
  originality: number,
  portfolioValue: number
) {
  return { technicalValue, implementationEvidence, seoOpportunity, originality, portfolioValue };
}

function collectEvidence(
  ctx: AnalysisContext,
  keywords: string[]
): ImplementationEvidence[] {
  const evidence: ImplementationEvidence[] = [];
  const lowerKeywords = keywords.map((k) => k.toLowerCase());

  for (const f of ctx.files) {
    const pathLower = f.path.toLowerCase();
    if (lowerKeywords.some((k) => pathLower.includes(k))) {
      evidence.push({
        filePath: f.path,
        evidenceType: pathLower.endsWith(".md") ? "docs" : "source",
        explanation: `File path matches analysis signal: ${f.path}`,
        confidence: 0.75,
      });
    }
  }

  // Also scan key contents
  for (const [path, content] of Object.entries(ctx.keyContents)) {
    const contentLower = content.toLowerCase();
    for (const k of lowerKeywords) {
      if (contentLower.includes(k) && !evidence.some((e) => e.filePath === path)) {
        evidence.push({
          filePath: path,
          evidenceType: "source",
          explanation: `Content references "${k}"`,
          confidence: 0.7,
        });
        break;
      }
    }
  }

  return evidence.slice(0, 8);
}

interface Signals {
  hasTypeScript: boolean;
  hasNext: boolean;
  hasPython: boolean;
  hasML: boolean;
  hasMLConfig: boolean;
  hasAuth: boolean;
  hasApiRoutes: boolean;
  hasExpress: boolean;
  hasFastAPI: boolean;
  hasPrisma: boolean;
  hasSQL: boolean;
  hasORM: boolean;
  hasQueue: boolean;
  hasTests: boolean;
  hasDocker: boolean;
  hasCI: boolean;
  hasLLM: boolean;
  hasOpenAI: boolean;
  hasSecuritySignals: boolean;
  hasCaching: boolean;
  hasPerf: boolean;
  hasMonorepo: boolean;
  hasOffline: boolean;
}

function extractSignals(ctx: AnalysisContext): Signals {
  const allPaths = ctx.files.map((f) => f.path.toLowerCase()).join("\n");
  const readme = (ctx.readme || "").toLowerCase();
  const packageJson = ctx.keyContents["package.json"]?.toLowerCase() || "";
  const combined = allPaths + "\n" + readme + "\n" + packageJson;

  return {
    hasTypeScript: /\.tsx?$|typescript|tsconfig/.test(combined),
    hasNext: /next\.js|next\/|"next"/.test(combined),
    hasPython: /\.py$|python|requirements\.txt|pyproject/.test(combined),
    hasML: /scikit|tensorflow|pytorch|sklearn|keras|xgboost|mlflow|huggingface/.test(combined),
    hasMLConfig: /model\.|train\.|pipeline|mlflow|models\//.test(combined),
    hasAuth: /oauth|jwt|passport|next-auth|auth0|clerk|supabase.*auth|session/.test(combined),
    hasApiRoutes: /\/api\/|route\.ts|api\/route/.test(combined),
    hasExpress: /express|"express"/.test(combined),
    hasFastAPI: /fastapi|uvicorn/.test(combined),
    hasPrisma: /prisma|schema\.prisma/.test(combined),
    hasSQL: /\.sql$|postgres|mysql|sqlite/.test(combined),
    hasORM: /drizzle|typeorm|sequelize|knex|sqlalchemy/.test(combined),
    hasQueue: /bullmq|bull|bee-queue|agenda|celery|sidekiq|redis.*queue/.test(combined),
    hasTests: /__tests__|\.test\.|\.spec\.|vitest|jest|pytest|mocha/.test(combined),
    hasDocker: /dockerfile|docker-compose/.test(combined),
    hasCI: /\.github\/workflows|gitlab-ci|circleci|travis/.test(combined),
    hasLLM: /langchain|llamaindex|openai|anthropic|llm|gpt-4|claude/.test(combined),
    hasOpenAI: /openai|"openai"/.test(combined),
    hasSecuritySignals: /helmet|rate.?limit|csrf|sanitize|xss|cors|encrypt|bcrypt/.test(combined),
    hasCaching: /redis|cache|lru-cache|swr|react-query/.test(combined),
    hasPerf: /performance|benchmark|profiler|optimize/.test(combined),
    hasMonorepo: /pnpm-workspace|turbo\.json|lerna\.json|nx\.json|packages\//.test(combined),
    hasOffline: /service.?worker|workbox|indexeddb|offline|pwa/.test(combined),
  };
}

function deriveDifficulty(signals: Signals): Difficulty {
  let score = 0;
  if (signals.hasLLM) score += 2;
  if (signals.hasQueue) score += 1;
  if (signals.hasAuth) score += 1;
  if (signals.hasMonorepo) score += 1;
  if (signals.hasSecuritySignals) score += 1;
  if (signals.hasML) score += 2;
  if (score >= 4) return "EXPERT";
  if (score >= 2) return "ADVANCED";
  if (score >= 1) return "INTERMEDIATE";
  return "BEGINNER";
}

function dedupe(ops: ArticleOpportunity[]): ArticleOpportunity[] {
  const seen = new Set<string>();
  return ops.filter((o) => {
    const key = o.primaryKeyword.toLowerCase().slice(0, 40);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
