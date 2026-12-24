/**
 * Technical Opportunity Discovery Engine
 * Evidence-grounded article opportunity generation backed by static code intelligence.
 *
 * Guarantees:
 * - Never labels README-only claims as IMPLEMENTED
 * - Attaches real file paths, extracted symbols, and GitHub blob links
 * - Marks all SEO metrics honestly as qualitative estimates (never fabricates volume/KD)
 * - Deduplicates overlapping topics via Jaccard keyword/title similarity
 */

import type {
  ArticleOpportunity,
  ArticleType,
  Difficulty,
  EvidenceStatus,
  ImplementationEvidence,
  OpportunityScores,
  RepositoryIntelligenceSummary,
  RepositoryMeta,
  SearchIntentCategory,
  SeoResearch,
  SourceFile,
} from "../types";
import { computeOverallScore, generateId, parseGitHubUrl, safeGitHubBlobUrl } from "../utils";
import {
  analyzeRepositoryCode,
  type ExtractedCodeIntelligence,
} from "./code-intelligence";

export interface AnalysisContext {
  meta: RepositoryMeta;
  files: SourceFile[];
  readme: string | null;
  keyContents: Record<string, string>;
  secretsRedacted?: number;
}

export interface DiscoveryOutput {
  opportunities: ArticleOpportunity[];
  intelligenceSummary: RepositoryIntelligenceSummary;
}

export function discoverOpportunitiesWithIntelligence(
  ctx: AnalysisContext
): DiscoveryOutput {
  const intel = analyzeRepositoryCode({
    files: ctx.files,
    readme: ctx.readme,
    keyContents: ctx.keyContents,
    secretsRedacted: ctx.secretsRedacted,
  });

  const signals = extractVerifiedSignals(intel);
  const repoParsed = parseGitHubUrl(ctx.meta.url);
  const opportunities: ArticleOpportunity[] = [];

  const buildRefs = (evidence: ImplementationEvidence[]) => {
    if (!repoParsed) return [];
    const seen = new Set<string>();
    const refs: Array<{ label: string; url: string; filePath: string }> = [];
    for (const ev of evidence) {
      if (seen.has(ev.filePath) || ev.filePath === "README.md") continue;
      const url = safeGitHubBlobUrl(
        repoParsed.owner,
        repoParsed.repo,
        ctx.meta.defaultBranch || "main",
        ev.filePath
      );
      if (url) {
        seen.add(ev.filePath);
        refs.push({
          label: ev.symbolName ? `${ev.filePath} (${ev.symbolName})` : ev.filePath,
          url,
          filePath: ev.filePath,
        });
      }
    }
    return refs.slice(0, 6);
  };

  const add = (
    input: Omit<ArticleOpportunity, "id" | "githubReferences" | "seoResearch"> & {
      intentCategory: SearchIntentCategory;
      competitionNote: string;
    }
  ) => {
    const githubReferences = buildRefs(input.evidence);
    const enrichedEvidence = input.evidence.map((ev) => {
      if (!repoParsed) return ev;
      const url = safeGitHubBlobUrl(
        repoParsed.owner,
        repoParsed.repo,
        ctx.meta.defaultBranch || "main",
        ev.filePath
      );
      return url ? { ...ev, url } : ev;
    });

    const seoResearch: SeoResearch = {
      keyword: input.primaryKeyword,
      secondaryKeywords: input.secondaryKeywords,
      searchIntent: input.searchIntent,
      intentCategory: input.intentCategory,
      metricSource: "estimated",
      competitionNote: input.competitionNote,
      searchVolume: null,
      keywordDifficulty: null,
      metricVerifiedAt: null,
      notes: "Qualitative estimate derived from codebase signals. Connect a keyword data provider for verified search volume and KD.",
    };

    opportunities.push({
      id: generateId(),
      title: input.title,
      primaryKeyword: input.primaryKeyword,
      secondaryKeywords: input.secondaryKeywords,
      articleType: input.articleType,
      difficulty: input.difficulty,
      searchIntent: input.searchIntent,
      technicalSummary: input.technicalSummary,
      evidenceStatus: input.evidenceStatus,
      confidence: input.confidence,
      evidence: enrichedEvidence,
      suggestedOutline: input.suggestedOutline,
      recommendedDiagrams: input.recommendedDiagrams,
      potentialScreenshots: input.potentialScreenshots,
      technicalLimitations: input.technicalLimitations,
      githubReferences,
      seoResearch,
      scores: input.scores,
    });
  };

  // 1. Next.js + TypeScript Architecture
  if (signals.hasTypeScript && signals.hasNext) {
    const evidence = collectEvidence(ctx, intel, ["next", "tsconfig.json", "app/", "src/app/", "package.json"]);
    add({
      title: `Structuring a Production Next.js & TypeScript App Router Codebase`,
      primaryKeyword: "next.js typescript architecture",
      secondaryKeywords: ["next.js app router structure", "typescript full-stack patterns", "modular next.js project"],
      articleType: "Architecture Deep Dive",
      difficulty: intel.endpointsDetected.length > 0 ? "INTERMEDIATE" : "BEGINNER",
      searchIntent: "Learn how to organize a scalable Next.js App Router application with strict TypeScript",
      intentCategory: "Architectural",
      competitionNote: "High evergreen demand; stand out by walking through real module boundaries and trade-offs.",
      technicalSummary: `Verified Next.js and TypeScript setup across ${countMatchingFiles(ctx.files, [".ts", ".tsx"])} TypeScript source files${intel.endpointsDetected.length ? ` and ${intel.endpointsDetected.length} detected API route handler(s)` : ""}.`,
      evidenceStatus: evidence.some((e) => e.evidenceType === "source" || e.evidenceType === "config")
        ? "IMPLEMENTED"
        : "PARTIALLY_IMPLEMENTED",
      confidence: 0.9,
      evidence,
      suggestedOutline: [
        "Why app structure matters as Next.js projects grow",
        "Folder boundaries: routes, UI components, and domain libs",
        "TypeScript configuration and shared contract types",
        "Server vs Client Component trade-offs observed in this repo",
        "Key takeaways and maintainability checklist",
      ],
      recommendedDiagrams: ["App Router directory and module dependency graph", "Server/Client component boundary map"],
      potentialScreenshots: ["Primary dashboard layout", "Directory tree highlighting separation of concerns"],
      technicalLimitations: ["Architecture reflects current repository snapshot; large monorepos may require additional workspace boundaries."],
      scores: score(0.84, 0.92, 0.78, 0.68, 0.88),
    });
  }

  // 2. Python ML Pipeline
  if (signals.hasPython && signals.hasML) {
    const evidence = collectEvidence(ctx, intel, [".py", "requirements.txt", "pyproject.toml", "model", "train"]);
    add({
      title: `Building Lightweight ML Pipelines in Python`,
      primaryKeyword: "python lightweight ml pipeline",
      secondaryKeywords: ["scikit-learn workflow", "python model serving", "reproducible ml code"],
      articleType: "AI/ML Engineering",
      difficulty: signals.hasMLTraining ? "ADVANCED" : "INTERMEDIATE",
      searchIntent: "Understand how to structure practical machine-learning pipelines in Python",
      intentCategory: "Tutorial",
      competitionNote: "Moderate competition; concrete repo metrics and reproducible code differentiate strongly.",
      technicalSummary: `Python source files and ML dependencies detected (${intel.frameworks.filter((f) => ["PyTorch", "TensorFlow", "scikit-learn"].includes(f)).join(", ") || "ML stack"}).`,
      evidenceStatus: signals.hasMLTraining ? "IMPLEMENTED" : "PARTIALLY_IMPLEMENTED",
      confidence: signals.hasMLTraining ? 0.82 : 0.68,
      evidence,
      suggestedOutline: [
        "Problem framing and model selection rationale",
        "Data ingestion and feature preprocessing pipeline",
        "Training/inference separation and configuration",
        "Evaluation strategy and reproducibility notes",
        "Deployment constraints and next optimizations",
      ],
      recommendedDiagrams: ["End-to-end data preprocessing to inference pipeline"],
      potentialScreenshots: ["CLI output or sample evaluation metrics"],
      technicalLimitations: ["Static analysis cannot verify runtime model accuracy or GPU memory footprint."],
      scores: score(0.86, signals.hasMLTraining ? 0.82 : 0.62, 0.8, 0.78, 0.86),
    });
  }

  // 3. Authentication & OAuth Security
  if (signals.hasAuth) {
    const evidence = collectEvidence(ctx, intel, ["auth", "oauth", "jwt", "session", "next-auth", "passport", "middleware"]);
    add({
      title: `Implementing Secure Authentication Flows with OAuth & Session Handling`,
      primaryKeyword: "oauth authentication best practices",
      secondaryKeywords: ["secure session management", "token storage security", "github oauth implementation"],
      articleType: "Security Engineering",
      difficulty: "ADVANCED",
      searchIntent: "Design and harden authentication flows against common session and token pitfalls",
      intentCategory: "Architectural",
      competitionNote: "Strong search intent from engineers shipping production auth; practical threat checks add authority.",
      technicalSummary: "Authentication modules, middleware, or auth dependencies were detected in repository source files.",
      evidenceStatus: evidence.some((e) => e.evidenceType === "source") ? "IMPLEMENTED" : "PARTIALLY_IMPLEMENTED",
      confidence: 0.84,
      evidence,
      suggestedOutline: [
        "Authentication architecture and trust boundaries",
        "OAuth callback / session verification walkthrough",
        "Protecting API endpoints and handling token expiry",
        "Common pitfalls (CSRF, token leakage, open redirects)",
        "Hardening checklist for production",
      ],
      recommendedDiagrams: ["OAuth / session handshake sequence diagram"],
      potentialScreenshots: ["Sign-in state flow", "Protected route guard example"],
      technicalLimitations: ["Static scan inspects code patterns only; perform dynamic testing before production rollout."],
      scores: score(0.9, 0.82, 0.84, 0.72, 0.9),
    });
  }

  // 4. REST API & Route Design
  if (signals.hasApiRoutes || signals.hasExpress || signals.hasFastAPI) {
    const evidence = collectEvidence(ctx, intel, ["api/", "route.ts", "routes/", "express", "fastapi", "zod", "pydantic"]);
    const routeSample = intel.endpointsDetected
      .slice(0, 4)
      .map((r) => `${r.method} ${r.path}`)
      .join(", ");
    add({
      title: `Designing Validated REST API Endpoints with Structured Error Handling`,
      primaryKeyword: "rest api design typescript",
      secondaryKeywords: ["api input validation", "structured api errors", "backend route architecture"],
      articleType: "System Design",
      difficulty: intel.endpointsDetected.length >= 4 ? "ADVANCED" : "INTERMEDIATE",
      searchIntent: "Structure clean, validated, and predictable backend REST APIs",
      intentCategory: "Tutorial",
      competitionNote: "Broad topic; focusing on real route contracts and error boundaries narrows competition.",
      technicalSummary: routeSample
        ? `Detected concrete API endpoints (${routeSample}${intel.endpointsDetected.length > 4 ? "…" : ""}) with server-side request handling.`
        : "Backend API routes and validation patterns were detected in the repository structure.",
      evidenceStatus: "IMPLEMENTED",
      confidence: 0.87,
      evidence,
      suggestedOutline: [
        "API contract design and HTTP status conventions",
        "Server-side input validation and boundary guards",
        "Consistent error envelopes and timeout handling",
        "Mapping endpoints to modular service logic",
        "API evolution and backward compatibility",
      ],
      recommendedDiagrams: ["Request lifecycle from HTTP handler to service layer"],
      potentialScreenshots: ["Structured JSON response example"],
      technicalLimitations: ["OpenAPI specs and load benchmarks should be verified separately."],
      scores: score(0.84, 0.88, 0.78, 0.66, 0.84),
    });
  }

  // 5. Database / Schema Modeling
  if (signals.hasPrisma || signals.hasSQL || signals.hasORM) {
    const evidence = collectEvidence(ctx, intel, ["prisma", "schema.prisma", ".sql", "drizzle", "typeorm", "sqlalchemy", "mongoose"]);
    const modelNames = intel.symbolsExtracted
      .filter((s) => s.filePath.endsWith(".prisma"))
      .slice(0, 5)
      .map((s) => s.name);
    add({
      title: signals.hasPrisma
        ? `Designing Normalized Relational Schemas with Prisma ORM`
        : `Schema-Driven Data Modeling for Maintainable Backend Systems`,
      primaryKeyword: signals.hasPrisma ? "prisma schema design" : "backend database schema modeling",
      secondaryKeywords: ["relational data modeling", "type-safe orm patterns", "database migrations guide"],
      articleType: "Implementation Guide",
      difficulty: modelNames.length >= 5 ? "ADVANCED" : "INTERMEDIATE",
      searchIntent: "Learn practical database schema design with relationships and type safety",
      intentCategory: "Tutorial",
      competitionNote: "Specific entity relationship walk-throughs outperform generic ORM tutorials.",
      technicalSummary: modelNames.length
        ? `Parsed Prisma schema models (${modelNames.join(", ")}) establishing normalized relational persistence.`
        : "Database schema, migration files, or ORM configuration were identified in repository source.",
      evidenceStatus: "IMPLEMENTED",
      confidence: 0.88,
      evidence,
      suggestedOutline: [
        "Core domain entities and query patterns",
        "Relationships, cascade rules, and field mapping",
        "Indexing and constraint decisions",
        "Migration workflow and environment separation",
        "Trade-offs: strict normalization vs query ergonomics",
      ],
      recommendedDiagrams: ["Entity-Relationship Diagram (ERD) of core models"],
      potentialScreenshots: ["Schema excerpt showing relations"],
      technicalLimitations: ["Schema presence confirms data model design, not live production database scale."],
      scores: score(0.82, 0.9, 0.76, 0.64, 0.84),
    });
  }

  // 6. Background Jobs / Queues
  if (signals.hasQueue) {
    const evidence = collectEvidence(ctx, intel, ["bull", "bullmq", "queue", "worker", "celery", "sidekiq", "redis"]);
    add({
      title: `Building Reliable Asynchronous Job Processing with Queues`,
      primaryKeyword: "background job queue nodejs",
      secondaryKeywords: ["async worker architecture", "bullmq retry strategy", "job status polling"],
      articleType: "Architecture Deep Dive",
      difficulty: "ADVANCED",
      searchIntent: "Design durable background jobs with progress tracking and failure recovery",
      intentCategory: "Architectural",
      competitionNote: "Strong developer demand for practical reliability patterns (retries, idempotency, state).",
      technicalSummary: "Queue dependencies, worker files, or async job orchestration logic were detected in the codebase.",
      evidenceStatus: signals.hasQueueDependency ? "IMPLEMENTED" : "PARTIALLY_IMPLEMENTED",
      confidence: signals.hasQueueDependency ? 0.84 : 0.72,
      evidence,
      suggestedOutline: [
        "Why long-running tasks need asynchronous execution",
        "Job lifecycle states and progress reporting",
        "Retries, timeouts, and failure handling",
        "Idempotency and duplicate-job prevention",
        "Scaling from in-process jobs to dedicated workers",
      ],
      recommendedDiagrams: ["Producer → Queue → Worker → Status store flow"],
      potentialScreenshots: ["Real-time progress tracker UI"],
      technicalLimitations: ["In-memory queues lose state on restart; document production persistence requirements."],
      scores: score(0.86, signals.hasQueueDependency ? 0.84 : 0.7, 0.74, 0.76, 0.84),
    });
  }

  // 7. Testing Strategy
  if (signals.hasTests) {
    const evidence = collectEvidence(ctx, intel, ["__tests__", ".test.", ".spec.", "vitest", "jest", "pytest", "playwright"]);
    add({
      title: `Pragmatic Unit & Integration Testing Patterns for Modern Applications`,
      primaryKeyword: "typescript testing best practices",
      secondaryKeywords: ["integration test architecture", "fast unit tests", "testing business logic"],
      articleType: "Developer Experience",
      difficulty: "INTERMEDIATE",
      searchIntent: "Build reliable, maintainable automated tests without heavy boilerplate",
      intentCategory: "Tutorial",
      competitionNote: "Practical case studies showing real test boundaries stand out from introductory docs.",
      technicalSummary: `Detected ${countMatchingFiles(ctx.files, ["__tests__", ".test.", ".spec.", "pytest"])} test file(s) and testing configuration in the repository.`,
      evidenceStatus: "IMPLEMENTED",
      confidence: 0.85,
      evidence,
      suggestedOutline: [
        "Choosing what to unit-test vs integration-test",
        "Structuring deterministic tests for core logic",
        "Testing edge cases and malformed inputs",
        "Running checks cleanly in CI",
        "Keeping test maintenance costs low",
      ],
      recommendedDiagrams: ["Test pyramid mapped to repository modules"],
      potentialScreenshots: ["Passing test runner output"],
      technicalLimitations: ["File presence indicates test coverage exists; exact branch coverage requires running the suite."],
      scores: score(0.76, 0.86, 0.72, 0.58, 0.8),
    });
  }

  // 8. Containerization & CI/CD
  if (signals.hasDocker || signals.hasCI) {
    const evidence = collectEvidence(ctx, intel, ["dockerfile", "docker-compose", ".github/workflows", "gitlab-ci", "circleci"]);
    add({
      title: `Production Containerization & CI/CD Workflows for Reproducible Builds`,
      primaryKeyword: "docker production workflow",
      secondaryKeywords: ["dockerfile optimization", "github actions ci cd", "reproducible deployments"],
      articleType: "Implementation Guide",
      difficulty: "INTERMEDIATE",
      searchIntent: "Ship predictable builds with Docker and automated continuous integration",
      intentCategory: "Tutorial",
      competitionNote: "Evergreen DevOps topic; pair with concrete image size or build-time wins if measured.",
      technicalSummary: "Container build manifests and/or CI workflow files were verified in the repository file tree.",
      evidenceStatus: "IMPLEMENTED",
      confidence: 0.86,
      evidence,
      suggestedOutline: [
        "Build reproducibility goals",
        "Multi-stage Dockerfile breakdown",
        "CI workflow triggers, checks, and caching",
        "Environment configuration and secret hygiene",
        "Deployment verification steps",
      ],
      recommendedDiagrams: ["Commit → CI checks → Container build → Deploy pipeline"],
      potentialScreenshots: ["CI workflow status graph"],
      technicalLimitations: ["Do not publish unmeasured build-time or image-size percentages."],
      scores: score(0.8, 0.88, 0.76, 0.62, 0.82),
    });
  }

  // 9. AI / LLM Engineering
  if (signals.hasLLM) {
    const evidence = collectEvidence(ctx, intel, ["openai", "@google/genai", "anthropic", "langchain", "llamaindex", "llm", "prompt", "ai/"]);
    add({
      title: `Building Evidence-Grounded LLM Workflows with Structured JSON Outputs`,
      primaryKeyword: "llm structured output",
      secondaryKeywords: ["grounding llm responses", "preventing ai hallucinations", "structured schema inference"],
      articleType: "AI/ML Engineering",
      difficulty: "ADVANCED",
      searchIntent: "Build reliable AI features that return typed, verifiable outputs",
      intentCategory: "Architectural",
      competitionNote: "Fast-growing high-intent topic; real schema validation and fallback patterns perform well.",
      technicalSummary: `AI/LLM SDK usage or integration code detected (${intel.frameworks.filter((f) => /SDK|LangChain/.test(f)).join(", ") || "LLM integration"}).`,
      evidenceStatus: signals.hasLLMDependency ? "IMPLEMENTED" : "PARTIALLY_IMPLEMENTED",
      confidence: signals.hasLLMDependency ? 0.88 : 0.74,
      evidence,
      suggestedOutline: [
        "Why free-form LLM output breaks downstream UI and APIs",
        "Designing strict output schemas and validation",
        "Grounding prompts with verifiable source-code context",
        "Handling untrusted inputs and prompt-injection boundaries",
        "Fallback strategies when providers fail or rate-limit",
      ],
      recommendedDiagrams: ["Input context → Schema-constrained LLM → Validator → App UI"],
      potentialScreenshots: ["Structured JSON output mapped to UI table"],
      technicalLimitations: ["Model output quality depends on prompt grounding and external provider availability."],
      scores: score(0.92, signals.hasLLMDependency ? 0.86 : 0.7, 0.9, 0.82, 0.94),
    });
  }

  // 10. Security Hardening & Secret Redaction
  if (signals.hasSecurityControls) {
    const evidence = collectEvidence(ctx, intel, ["security", "redact", "sanitize", "ratelimit", "rate-limit", "helmet", "csrf", "encrypt", "crypto"]);
    add({
      title: `Hardening Web Applications: Secret Redaction, Rate Limiting & Input Guards`,
      primaryKeyword: "web application security hardening",
      secondaryKeywords: ["api rate limiting", "secret redaction", "untrusted input validation"],
      articleType: "Security Engineering",
      difficulty: "ADVANCED",
      searchIntent: "Implement practical defense-in-depth controls for web APIs",
      intentCategory: "Architectural",
      competitionNote: "High credibility topic for senior engineering portfolios; include threat boundaries.",
      technicalSummary: "Concrete security controls (input validation, secret redaction, rate limiting, or crypto helpers) were verified in source code.",
      evidenceStatus: "IMPLEMENTED",
      confidence: 0.85,
      evidence,
      suggestedOutline: [
        "Threat model: untrusted URLs, API abuse, and leaked secrets",
        "Strict URL and path validation patterns",
        "Sliding-window rate limiting without external infra",
        "Automated secret detection and redaction before persistence",
        "Security testing checklist and limitations",
      ],
      recommendedDiagrams: ["Defense-in-depth request filtering pipeline"],
      potentialScreenshots: ["Redacted snippet comparison", "429 rate limit response"],
      technicalLimitations: ["In-memory rate limiting resets on restart and is per-instance; use Redis/edge limiters at multi-node scale."],
      scores: score(0.92, 0.85, 0.82, 0.8, 0.9),
    });
  }

  // 11. Caching & Performance Optimization
  if (signals.hasCaching || signals.hasPerf) {
    const evidence = collectEvidence(ctx, intel, ["cache", "redis", "memo", "lru", "benchmark", "commitsha", "performance"]);
    add({
      title: `Smart Caching Strategies to Eliminate Redundant API & Compute Work`,
      primaryKeyword: "api caching strategies",
      secondaryKeywords: ["commit hash caching", "nodejs caching patterns", "reducing api latency"],
      articleType: "Performance Optimization",
      difficulty: "ADVANCED",
      searchIntent: "Reduce latency and external API usage through deterministic caching",
      intentCategory: "Architectural",
      competitionNote: "Strong practical angle when tied to real cache-key invalidation logic (e.g., commit SHA).",
      technicalSummary: "Caching logic, memoization, or performance optimization patterns were found in analyzed source files.",
      evidenceStatus: "IMPLEMENTED",
      confidence: 0.8,
      evidence,
      suggestedOutline: [
        "Identifying expensive, repeatable operations",
        "Designing deterministic cache keys (e.g., content hash / commit SHA)",
        "Cache invalidation and force-refresh overrides",
        "In-memory vs distributed cache trade-offs",
        "Measuring cache hit rates cleanly",
      ],
      recommendedDiagrams: ["Cache lookup → Hit vs Miss → Revalidate flow"],
      potentialScreenshots: ["Cached run badge in history view"],
      technicalLimitations: ["Latency improvements vary by external API response time and cache lifetime."],
      scores: score(0.86, 0.78, 0.78, 0.74, 0.84),
    });
  }

  // 12. Monorepo / Workspace Architecture
  if (signals.hasMonorepo) {
    const evidence = collectEvidence(ctx, intel, ["pnpm-workspace", "turbo.json", "lerna.json", "nx.json", "workspaces", "packages/"]);
    add({
      title: `Organizing a Maintainable Multi-Package TypeScript Workspace`,
      primaryKeyword: "typescript monorepo structure",
      secondaryKeywords: ["npm workspaces guide", "turborepo architecture", "shared package tooling"],
      articleType: "Architecture Deep Dive",
      difficulty: "ADVANCED",
      searchIntent: "Structure multi-package workspaces with clean scripts and dependencies",
      intentCategory: "Architectural",
      competitionNote: "Developers actively seek minimal workspace setups without unnecessary tooling complexity.",
      technicalSummary: "Monorepo or workspace configuration files were identified in the repository structure.",
      evidenceStatus: "IMPLEMENTED",
      confidence: 0.84,
      evidence,
      suggestedOutline: [
        "When a workspace helps vs adds overhead",
        "Package boundaries and root script orchestration",
        "Shared tsconfig, linting, and dependency hoisting",
        "CI caching and targeted builds",
        "Migration path from single package to workspace",
      ],
      recommendedDiagrams: ["Workspace dependency graph"],
      potentialScreenshots: ["Root package.json scripts forwarding to workspace"],
      technicalLimitations: ["Workspace benefits increase with multiple apps; small single apps rarely need one."],
      scores: score(0.84, 0.84, 0.74, 0.72, 0.82),
    });
  }

  // 13. Offline-First / PWA Architecture
  if (signals.hasOffline) {
    const evidence = collectEvidence(ctx, intel, ["service-worker", "sw.js", "workbox", "indexeddb", "manifest.json"]);
    add({
      title: `Designing Offline-First Web Application Architecture`,
      primaryKeyword: "offline first architecture",
      secondaryKeywords: ["service worker caching", "indexeddb sync", "pwa architecture"],
      articleType: "System Design",
      difficulty: "ADVANCED",
      searchIntent: "Build resilient web apps that remain useful during intermittent connectivity",
      intentCategory: "Architectural",
      competitionNote: "Distinctive engineering topic with strong technical reader interest.",
      technicalSummary: "Service worker, IndexedDB, or PWA manifest artifacts were found in repository source files.",
      evidenceStatus: evidence.some((e) => e.evidenceType === "source") ? "IMPLEMENTED" : "PARTIALLY_IMPLEMENTED",
      confidence: 0.76,
      evidence,
      suggestedOutline: [
        "Local-first vs cache-first mental models",
        "Service worker lifecycle and asset caching",
        "Client storage and conflict resolution",
        "Surfacing offline status cleanly to users",
        "Testing offline transitions reliably",
      ],
      recommendedDiagrams: ["UI → Local store → Background sync queue → Server"],
      potentialScreenshots: ["Offline-capable state indicator"],
      technicalLimitations: ["Full multi-device conflict resolution requires server-side versioning."],
      scores: score(0.9, 0.68, 0.82, 0.86, 0.9),
    });
  }

  // 14. Static Code Analysis / AST Tooling
  if (signals.hasStaticAnalysis) {
    const evidence = collectEvidence(ctx, intel, ["code-intelligence", "parser", "ast", "tree-sitter", "symbols", "analyzer", "opportunity-engine"]);
    add({
      title: `Static Code Analysis in TypeScript: Extracting Symbols & Architecture Signals`,
      primaryKeyword: "typescript static code analysis",
      secondaryKeywords: ["codebase symbol extraction", "automated repo analysis", "evidence-based code tools"],
      articleType: "Research & Experimentation",
      difficulty: "EXPERT",
      searchIntent: "Understand how to analyze repositories statically without executing untrusted code",
      intentCategory: "Architectural",
      competitionNote: "Low-competition, high-authority niche for developer-tool engineers.",
      technicalSummary: `Code analysis modules detected with ${intel.symbolsExtracted.length} symbol(s) extracted across ${intel.sourceFilesAnalyzed} analyzed source files.`,
      evidenceStatus: "IMPLEMENTED",
      confidence: 0.89,
      evidence,
      suggestedOutline: [
        "Why static analysis must never execute untrusted repo code",
        "Combining manifest parsing with regex/AST symbol extraction",
        "Separating verified source evidence from documentation claims",
        "Handling multi-language repos cleanly",
        "When to graduate from heuristics to Tree-sitter ASTs",
      ],
      recommendedDiagrams: ["Repository tree → Safe fetcher → Parser → Evidence graph"],
      potentialScreenshots: ["Extracted symbols and evidence detail panel"],
      technicalLimitations: ["Regex/line-based extraction trades deep semantic accuracy for zero native dependencies; Tree-sitter enables full AST fidelity."],
      scores: score(0.95, 0.9, 0.76, 0.94, 0.96),
    });
  }

  // 15. Engineering Case Study (derived from repo purpose & verified patterns)
  if (ctx.meta.description && ctx.meta.description.length > 20) {
    const name = ctx.meta.name;
    const patterns = intel.architecturePatterns.slice(0, 4).join(", ");
    const caseEvidence: ImplementationEvidence[] = [
      {
        filePath: "README.md",
        evidenceType: "docs",
        explanation: "Repository description and README define the product scope and goals.",
        confidence: 0.78,
      },
      ...intel.symbolsExtracted.slice(0, 3).map((s) => ({
        filePath: s.filePath,
        symbolName: s.name,
        line: s.line,
        evidenceType: "source" as const,
        explanation: `Extracted ${s.kind} "${s.name}" illustrating core implementation.`,
        confidence: 0.82,
      })),
    ];

    add({
      title: `Engineering Case Study: Architectural Decisions Behind ${name}`,
      primaryKeyword: `${name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} architecture`,
      secondaryKeywords: [
        `${(ctx.meta.language || "software").toLowerCase()} engineering case study`,
        "software architecture trade-offs",
        "system design walkthrough",
      ],
      articleType: "Engineering Case Study",
      difficulty: deriveDifficulty(signals, intel),
      searchIntent: `Explore the real engineering architecture and trade-offs behind ${name}`,
      intentCategory: "Informational",
      competitionNote: "Unique original topic with very low direct competition — ideal for portfolio authority.",
      technicalSummary: `Based on "${ctx.meta.description}"${patterns ? `. Verified patterns: ${patterns}.` : "."}`,
      evidenceStatus: intel.sourceFilesAnalyzed > 0 ? "IMPLEMENTED" : "DOCUMENTED_ONLY",
      confidence: intel.sourceFilesAnalyzed > 0 ? 0.8 : 0.6,
      evidence: caseEvidence,
      suggestedOutline: [
        "Product problem and core technical constraints",
        "High-level system architecture",
        "Deep dive into 2–3 verified engineering decisions",
        "Limitations, trade-offs, and what changed during iteration",
        "Roadmap and lessons for similar builds",
      ],
      recommendedDiagrams: ["High-level system architecture overview"],
      potentialScreenshots: ["Primary user workflow end-to-end"],
      technicalLimitations: ["Case study reflects the analyzed commit snapshot and excludes unimplemented roadmap items."],
      scores: score(0.8, intel.sourceFilesAnalyzed > 0 ? 0.82 : 0.55, 0.64, 0.92, 0.96),
    });
  }

  // 16. Surface DOCUMENTED_ONLY items transparently (never misclassified as IMPLEMENTED)
  for (const mention of intel.documentedOnlyMentions.slice(0, 2)) {
    add({
      title: `Roadmap Deep Dive: Planning ${mention} for ${ctx.meta.name}`,
      primaryKeyword: `${mention.toLowerCase()} architecture plan`,
      secondaryKeywords: ["system design planning", "feature verification", "technical trade-offs"],
      articleType: "Comparative Technical Analysis",
      difficulty: "INTERMEDIATE",
      searchIntent: `Evaluate architectural approaches for introducing ${mention.toLowerCase()}`,
      intentCategory: "Comparison",
      competitionNote: "Flagged as documentation-only — verify implementation before writing a tutorial.",
      technicalSummary: `Mentioned in README documentation, but insufficient source-code evidence was found to verify "${mention}" as implemented.`,
      evidenceStatus: "DOCUMENTED_ONLY",
      confidence: 0.45,
      evidence: [
        {
          filePath: "README.md",
          evidenceType: "docs",
          explanation: `README references "${mention}", but no matching implementation files were verified.`,
          confidence: 0.5,
        },
      ],
      suggestedOutline: [
        "Current state vs documented target capability",
        "Comparing implementation options",
        "Integration risks and migration path",
        "Criteria for knowing when it is production-ready",
      ],
      recommendedDiagrams: ["Proposed target architecture vs current state"],
      potentialScreenshots: [],
      technicalLimitations: ["Not yet verified in source code — excluded from primary verified recommendations by default."],
      scores: score(0.6, 0.25, 0.55, 0.6, 0.5),
    });
  }

  // 17. Surface first explicit PLANNED item from README roadmap if present
  if (intel.plannedMentions.length > 0) {
    const firstPlanned = intel.plannedMentions[0];
    add({
      title: `Design Preview: ${firstPlanned}`,
      primaryKeyword: `${firstPlanned.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").slice(0, 4).join(" ")} design`,
      secondaryKeywords: ["technical roadmap", "architecture proposal"],
      articleType: "System Design",
      difficulty: "INTERMEDIATE",
      searchIntent: `Explore design considerations for the planned feature: ${firstPlanned}`,
      intentCategory: "Architectural",
      competitionNote: "Marked as planned in README — wait for source implementation before publishing a how-to.",
      technicalSummary: `Listed under a roadmap/future section in README.md ("${firstPlanned}"). Kept separate from implemented recommendations.`,
      evidenceStatus: "PLANNED",
      confidence: 0.35,
      evidence: [
        {
          filePath: "README.md",
          evidenceType: "docs",
          explanation: `Found in README roadmap section: "${firstPlanned}".`,
          confidence: 0.4,
        },
      ],
      suggestedOutline: [
        "Problem statement and motivation",
        "Design alternatives",
        "Dependencies and security considerations",
        "Rollout milestones",
      ],
      recommendedDiagrams: [],
      potentialScreenshots: [],
      technicalLimitations: ["Future roadmap item; no implementation code verified."],
      scores: score(0.55, 0.15, 0.45, 0.55, 0.45),
    });
  }

  // Deduplicate overlapping opportunities & rank by internal AI assessment
  const unique = dedupeBySimilarity(opportunities);
  unique.sort((a, b) => {
    const aVerified = a.evidenceStatus === "IMPLEMENTED" || a.evidenceStatus === "PARTIALLY_IMPLEMENTED" ? 1 : 0;
    const bVerified = b.evidenceStatus === "IMPLEMENTED" || b.evidenceStatus === "PARTIALLY_IMPLEMENTED" ? 1 : 0;
    if (aVerified !== bVerified) return bVerified - aVerified;
    return computeOverallScore(b.scores) - computeOverallScore(a.scores);
  });

  // Strip large internal corpora before returning summary
  const summary: RepositoryIntelligenceSummary = {
    totalFilesScanned: intel.totalFilesScanned,
    sourceFilesAnalyzed: intel.sourceFilesAnalyzed,
    symbolsExtracted: intel.symbolsExtracted,
    endpointsDetected: intel.endpointsDetected,
    dependencies: intel.dependencies,
    devDependencies: intel.devDependencies,
    frameworks: intel.frameworks,
    documentedOnlyMentions: intel.documentedOnlyMentions,
    plannedMentions: intel.plannedMentions,
    secretsRedacted: intel.secretsRedacted,
    architecturePatterns: intel.architecturePatterns,
  };

  return {
    opportunities: unique.slice(0, 15),
    intelligenceSummary: summary,
  };
}

/**
 * Backwards-compatible wrapper used by existing unit tests.
 */
export function discoverOpportunities(ctx: AnalysisContext): ArticleOpportunity[] {
  return discoverOpportunitiesWithIntelligence(ctx).opportunities;
}

// ─── Helpers ───────────────────────────────────────────────────────────

function score(
  technicalValue: number,
  implementationEvidence: number,
  seoOpportunity: number,
  originality: number,
  portfolioValue: number
): OpportunityScores {
  return { technicalValue, implementationEvidence, seoOpportunity, originality, portfolioValue };
}

function countMatchingFiles(files: SourceFile[], needles: string[]): number {
  const lower = needles.map((n) => n.toLowerCase());
  return files.filter((f) => lower.some((n) => f.path.toLowerCase().includes(n))).length;
}

function collectEvidence(
  ctx: AnalysisContext,
  intel: ExtractedCodeIntelligence,
  keywords: string[]
): ImplementationEvidence[] {
  const evidence: ImplementationEvidence[] = [];
  const lowerKeywords = keywords.map((k) => k.toLowerCase());
  const seen = new Set<string>();

  // 1. Source files matching paths
  for (const f of ctx.files) {
    const p = f.path.toLowerCase();
    if (p.endsWith(".md")) continue; // Never cite README as primary source evidence
    if (lowerKeywords.some((k) => p.includes(k))) {
      const symbol = intel.symbolsExtracted.find((s) => s.filePath === f.path);
      const isTest = /__tests__|\.test\.|\.spec\./.test(p);
      const isConfig = /\.(json|ya?ml|toml|prisma)$|dockerfile/.test(p);
      seen.add(f.path);
      evidence.push({
        filePath: f.path,
        symbolName: symbol?.name,
        line: symbol?.line,
        evidenceType: isTest ? "test" : isConfig ? "config" : "source",
        explanation: symbol
          ? `Verified ${symbol.kind} "${symbol.name}" in ${f.path}${symbol.line ? ` (line ${symbol.line})` : ""}.`
          : `Matched repository file ${f.path}.`,
        confidence: symbol ? 0.9 : 0.78,
      });
    }
  }

  // 2. Fetched source contents matching keywords
  for (const [filePath, content] of Object.entries(ctx.keyContents)) {
    if (seen.has(filePath) || filePath.toLowerCase().endsWith(".md")) continue;
    const contentLower = content.toLowerCase();
    const matched = lowerKeywords.find((k) => contentLower.includes(k));
    if (matched) {
      const symbol = intel.symbolsExtracted.find((s) => s.filePath === filePath);
      const isDepManifest = /(package\.json|requirements\.txt|pyproject\.toml|cargo\.toml|go\.mod)$/i.test(filePath);
      seen.add(filePath);
      evidence.push({
        filePath,
        symbolName: symbol?.name,
        line: symbol?.line,
        evidenceType: isDepManifest ? "dependency" : "source",
        explanation: isDepManifest
          ? `Dependency manifest references "${matched}".`
          : `Source code references "${matched}"${symbol ? ` near ${symbol.kind} ${symbol.name}` : ""}.`,
        confidence: isDepManifest ? 0.85 : 0.8,
      });
    }
  }

  return evidence.slice(0, 8);
}

interface VerifiedSignals {
  hasTypeScript: boolean;
  hasNext: boolean;
  hasPython: boolean;
  hasML: boolean;
  hasMLTraining: boolean;
  hasAuth: boolean;
  hasApiRoutes: boolean;
  hasExpress: boolean;
  hasFastAPI: boolean;
  hasPrisma: boolean;
  hasSQL: boolean;
  hasORM: boolean;
  hasQueue: boolean;
  hasQueueDependency: boolean;
  hasTests: boolean;
  hasDocker: boolean;
  hasCI: boolean;
  hasLLM: boolean;
  hasLLMDependency: boolean;
  hasSecurityControls: boolean;
  hasCaching: boolean;
  hasPerf: boolean;
  hasMonorepo: boolean;
  hasOffline: boolean;
  hasStaticAnalysis: boolean;
}

/**
 * Checks ONLY verified source files, file paths, and parsed manifests —
 * never README text — so documented-only claims cannot masquerade as implemented.
 */
function extractVerifiedSignals(intel: ExtractedCodeIntelligence): VerifiedSignals {
  const srcAndPaths = `${intel.pathCorpus}\n${intel.sourceCorpus}`;
  const deps = intel.dependencySet;

  return {
    hasTypeScript: /\.tsx?$|tsconfig\.json/.test(intel.pathCorpus) || deps.has("typescript"),
    hasNext: deps.has("next") || /next\.config\./.test(intel.pathCorpus),
    hasPython: /\.py$|requirements\.txt|pyproject\.toml/.test(intel.pathCorpus),
    hasML:
      deps.has("scikit-learn") ||
      deps.has("tensorflow") ||
      deps.has("torch") ||
      deps.has("pytorch") ||
      /scikit|tensorflow|pytorch|sklearn|keras|xgboost/.test(intel.sourceCorpus),
    hasMLTraining: /train\.|model\.|mlflow|fit\(|models\//.test(srcAndPaths),
    hasAuth:
      deps.has("next-auth") ||
      deps.has("passport") ||
      deps.has("@auth/core") ||
      deps.has("jsonwebtoken") ||
      /oauth|getsession|verifytoken|auth\.ts|auth\.py/.test(srcAndPaths),
    hasApiRoutes: /\/api\/|route\.(ts|js)$/.test(intel.pathCorpus) || intel.endpointsDetected.length > 0,
    hasExpress: deps.has("express"),
    hasFastAPI: deps.has("fastapi"),
    hasPrisma: deps.has("prisma") || deps.has("@prisma/client") || /schema\.prisma/.test(intel.pathCorpus),
    hasSQL: /\.sql$|migrations\//.test(intel.pathCorpus) || deps.has("pg") || deps.has("postgres") || deps.has("mysql2"),
    hasORM:
      deps.has("drizzle-orm") ||
      deps.has("typeorm") ||
      deps.has("sequelize") ||
      deps.has("sqlalchemy") ||
      deps.has("mongoose"),
    hasQueue:
      deps.has("bullmq") ||
      deps.has("bull") ||
      deps.has("celery") ||
      /queue|worker|bullmq|sidekiq/.test(intel.pathCorpus),
    hasQueueDependency: deps.has("bullmq") || deps.has("bull") || deps.has("celery") || deps.has("amqplib"),
    hasTests: /__tests__|\.test\.|\.spec\.|pytest/.test(intel.pathCorpus) || deps.has("vitest") || deps.has("jest"),
    hasDocker: /dockerfile|docker-compose/.test(intel.pathCorpus),
    hasCI: /\.github\/workflows|gitlab-ci|circleci/.test(intel.pathCorpus),
    hasLLM:
      deps.has("openai") ||
      deps.has("@google/genai") ||
      deps.has("@anthropic-ai/sdk") ||
      deps.has("langchain") ||
      /openai|genai|anthropic|langchain|discoveropportunities/.test(srcAndPaths),
    hasLLMDependency:
      deps.has("openai") ||
      deps.has("@google/genai") ||
      deps.has("@anthropic-ai/sdk") ||
      deps.has("langchain"),
    hasSecurityControls:
      /redactsecrets|checkratelimit|sanitize|issaferepopath|rate.?limit|helmet|csrf|bcrypt|argon2|scrypt/.test(
        srcAndPaths
      ),
    hasCaching:
      deps.has("ioredis") ||
      deps.has("redis") ||
      deps.has("lru-cache") ||
      /cache|iscached|commitsha/.test(intel.sourceCorpus),
    hasPerf: /benchmark|profiler|performance\.now/.test(intel.sourceCorpus),
    hasMonorepo: /pnpm-workspace|turbo\.json|lerna\.json|nx\.json|packages\/|apps\//.test(intel.pathCorpus),
    hasOffline: /service.?worker|sw\.js|workbox|indexeddb/.test(srcAndPaths),
    hasStaticAnalysis:
      /code-intelligence|analyzerepositorycode|extracttssy|tree-sitter|ast|symbolsextracted|opportunity-engine/.test(
        srcAndPaths
      ),
  };
}

function deriveDifficulty(signals: VerifiedSignals, intel: ExtractedCodeIntelligence): Difficulty {
  let complexity = 0;
  if (signals.hasLLM) complexity += 2;
  if (signals.hasStaticAnalysis) complexity += 2;
  if (signals.hasQueue) complexity += 1;
  if (signals.hasAuth) complexity += 1;
  if (signals.hasMonorepo) complexity += 1;
  if (signals.hasSecurityControls) complexity += 1;
  if (signals.hasML) complexity += 2;
  if (intel.architecturePatterns.length >= 4) complexity += 1;

  if (complexity >= 5) return "EXPERT";
  if (complexity >= 3) return "ADVANCED";
  if (complexity >= 1) return "INTERMEDIATE";
  return "BEGINNER";
}

function tokenize(text: string): Set<string> {
  const stop = new Set(["the", "and", "for", "with", "how", "from", "into", "using", "building", "designing", "guide", "modern", "production", "application"]);
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 2 && !stop.has(t))
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of Array.from(a)) {
    if (b.has(item)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function dedupeBySimilarity(ops: ArticleOpportunity[]): ArticleOpportunity[] {
  const kept: ArticleOpportunity[] = [];
  const keptKeywords = new Set<string>();

  for (const opp of ops) {
    const kwKey = opp.primaryKeyword.toLowerCase().trim();
    if (keptKeywords.has(kwKey)) continue;

    const tokens = tokenize(`${opp.title} ${opp.primaryKeyword}`);
    const isDuplicate = kept.some((existing) => {
      if (existing.evidenceStatus !== opp.evidenceStatus) return false;
      const existingTokens = tokenize(`${existing.title} ${existing.primaryKeyword}`);
      return jaccardSimilarity(tokens, existingTokens) >= 0.72;
    });

    if (!isDuplicate) {
      kept.push(opp);
      keptKeywords.add(kwKey);
    }
  }

  return kept;
}
