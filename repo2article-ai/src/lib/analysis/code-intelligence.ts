/**
 * Static Code Intelligence Engine
 * Parses fetched manifests and source files (without executing untrusted code)
 * to extract symbols, API routes, dependencies, frameworks, architecture
 * patterns, and distinguish verified source code from README-only mentions.
 */

import type {
  CodeSymbol,
  DetectedEndpoint,
  RepositoryIntelligenceSummary,
  SourceFile,
} from "../types";

export interface ExtractedCodeIntelligence extends RepositoryIntelligenceSummary {
  /** Lowercased source-only text (excludes README/docs) */
  sourceCorpus: string;
  /** Lowercased file paths */
  pathCorpus: string;
  /** Lowercased README/docs text */
  docsCorpus: string;
  /** Lowercased manifest dependencies */
  dependencySet: Set<string>;
}

const KNOWN_FRAMEWORKS: Array<{ pkg: string; label: string }> = [
  { pkg: "next", label: "Next.js" },
  { pkg: "react", label: "React" },
  { pkg: "vue", label: "Vue" },
  { pkg: "nuxt", label: "Nuxt" },
  { pkg: "@sveltejs/kit", label: "SvelteKit" },
  { pkg: "@angular/core", label: "Angular" },
  { pkg: "express", label: "Express" },
  { pkg: "fastify", label: "Fastify" },
  { pkg: "hono", label: "Hono" },
  { pkg: "@nestjs/core", label: "NestJS" },
  { pkg: "tailwindcss", label: "Tailwind CSS" },
  { pkg: "prisma", label: "Prisma" },
  { pkg: "@prisma/client", label: "Prisma" },
  { pkg: "drizzle-orm", label: "Drizzle ORM" },
  { pkg: "typeorm", label: "TypeORM" },
  { pkg: "mongoose", label: "Mongoose" },
  { pkg: "zod", label: "Zod" },
  { pkg: "openai", label: "OpenAI SDK" },
  { pkg: "@google/genai", label: "Gemini SDK" },
  { pkg: "@anthropic-ai/sdk", label: "Anthropic SDK" },
  { pkg: "langchain", label: "LangChain" },
  { pkg: "bullmq", label: "BullMQ" },
  { pkg: "ioredis", label: "Redis" },
  { pkg: "redis", label: "Redis" },
  { pkg: "next-auth", label: "NextAuth" },
  { pkg: "vitest", label: "Vitest" },
  { pkg: "jest", label: "Jest" },
  { pkg: "playwright", label: "Playwright" },
  { pkg: "three", label: "Three.js" },
  { pkg: "socket.io", label: "Socket.IO" },
];

const CLAIM_CHECKS: Array<{ label: string; regex: RegExp; sourceRegex: RegExp }> = [
  {
    label: "GraphQL API",
    regex: /\bgraphql\b/i,
    sourceRegex: /\b(graphql|apollo|type-graphql|gql`|\.graphql)\b/i,
  },
  {
    label: "Kubernetes deployment",
    regex: /\bkubernetes\b|\bk8s\b/i,
    sourceRegex: /\b(apiVersion:\s*(apps|v1|networking)|kind:\s*(Deployment|Service|Ingress))\b/i,
  },
  {
    label: "OAuth / SSO authentication",
    regex: /\b(oauth|sso|single sign-on)\b/i,
    sourceRegex: /\b(oauth|next-auth|passport|auth0|clerk|getSession|verifyToken)\b/i,
  },
  {
    label: "Redis caching / queues",
    regex: /\bredis\b/i,
    sourceRegex: /\b(ioredis|createClient|redis\.get|redis\.set|bullmq)\b/i,
  },
  {
    label: "Offline-first / PWA support",
    regex: /\b(offline[- ]first|progressive web app|\bpwa\b|service worker)\b/i,
    sourceRegex: /\b(serviceWorker|workbox|indexedDB|self\.addEventListener\(["']fetch)\b/i,
  },
  {
    label: "Automated CI/CD pipeline",
    regex: /\b(ci\/cd|github actions|continuous integration)\b/i,
    sourceRegex: /\.github\/workflows|gitlab-ci|circleci/i,
  },
  {
    label: "End-to-end / unit test suite",
    regex: /\b(unit tests?|integration tests?|e2e tests?|test coverage)\b/i,
    sourceRegex: /__tests__|\.test\.|\.spec\.|vitest|jest|pytest|playwright/i,
  },
  {
    label: "Microservices architecture",
    regex: /\bmicroservices?\b/i,
    sourceRegex: /\b(grpc|protobuf|kafka|rabbitmq|amqplib|nats)\b/i,
  },
];

export function analyzeRepositoryCode(params: {
  files: SourceFile[];
  readme: string | null;
  keyContents: Record<string, string>;
  secretsRedacted?: number;
}): ExtractedCodeIntelligence {
  const { files, readme, keyContents, secretsRedacted = 0 } = params;

  const symbols: CodeSymbol[] = [];
  const endpoints: DetectedEndpoint[] = [];
  const dependencies: string[] = [];
  const devDependencies: string[] = [];
  const sourceChunks: string[] = [];

  // 1. Parse package.json manifest
  if (keyContents["package.json"]) {
    try {
      const pkg = JSON.parse(keyContents["package.json"]) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      if (pkg.dependencies && typeof pkg.dependencies === "object") {
        dependencies.push(...Object.keys(pkg.dependencies));
      }
      if (pkg.devDependencies && typeof pkg.devDependencies === "object") {
        devDependencies.push(...Object.keys(pkg.devDependencies));
      }
    } catch {
      // Ignore malformed JSON manifest
    }
  }

  // 2. Parse Python requirements.txt / pyproject.toml
  if (keyContents["requirements.txt"]) {
    for (const line of keyContents["requirements.txt"].split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const pkg = trimmed.split(/[=<>!~;\s\[]/)[0];
      if (pkg) dependencies.push(pkg.toLowerCase());
    }
  }

  if (keyContents["pyproject.toml"]) {
    const depRe = /["']([a-zA-Z0-9._-]+)(?:[=<>!~\[][^"']*)?["']/g;
    const knownPy = new Set(["fastapi", "django", "flask", "torch", "pytorch", "tensorflow", "scikit-learn", "openai", "langchain", "pydantic", "sqlalchemy", "celery", "redis", "pytest", "numpy", "pandas"]);
    let match: RegExpExecArray | null;
    while ((match = depRe.exec(keyContents["pyproject.toml"])) !== null) {
      const candidate = match[1].toLowerCase();
      if (knownPy.has(candidate)) {
        dependencies.push(candidate);
      }
    }
  }

  // 3. Parse Go go.mod
  if (keyContents["go.mod"]) {
    for (const line of keyContents["go.mod"].split(/\r?\n/)) {
      const m = line.trim().match(/^([a-zA-Z0-9._/-]+)\s+v\d+/);
      if (m) dependencies.push(m[1]);
    }
  }

  // 4. Parse Rust Cargo.toml
  if (keyContents["Cargo.toml"]) {
    let inDeps = false;
    for (const line of keyContents["Cargo.toml"].split(/\r?\n/)) {
      const trimmed = line.trim();
      if (/^\[(dev-)?dependencies\]/.test(trimmed)) {
        inDeps = true;
        continue;
      }
      if (/^\[/.test(trimmed)) {
        inDeps = false;
        continue;
      }
      if (inDeps) {
        const m = trimmed.match(/^([a-zA-Z0-9_-]+)\s*=/);
        if (m) dependencies.push(m[1]);
      }
    }
  }

  // 5. Inspect source files for symbols & API routes
  let sourceFilesAnalyzed = 0;
  for (const [filePath, content] of Object.entries(keyContents)) {
    const lowerPath = filePath.toLowerCase();
    if (lowerPath.endsWith(".md") || lowerPath.endsWith(".txt")) continue;
    sourceFilesAnalyzed += 1;
    sourceChunks.push(`/* ${filePath} */\n${content}`);

    if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(lowerPath)) {
      extractTsJsSymbols(filePath, content, symbols, endpoints);
    } else if (lowerPath.endsWith(".py")) {
      extractPythonSymbols(filePath, content, symbols, endpoints);
    } else if (lowerPath.endsWith(".go")) {
      extractGoSymbols(filePath, content, symbols, endpoints);
    } else if (lowerPath.endsWith(".rs")) {
      extractRustSymbols(filePath, content, symbols);
    } else if (lowerPath.endsWith(".prisma")) {
      extractPrismaModels(filePath, content, symbols);
    }
  }

  const dedupedDeps = Array.from(new Set(dependencies)).sort();
  const dedupedDevDeps = Array.from(new Set(devDependencies)).sort();
  const dependencySet = new Set([...dedupedDeps, ...dedupedDevDeps].map((d) => d.toLowerCase()));

  // Detect frameworks from verified manifests + known Python/Go packages
  const frameworkSet = new Set<string>();
  for (const fw of KNOWN_FRAMEWORKS) {
    if (dependencySet.has(fw.pkg.toLowerCase())) {
      frameworkSet.add(fw.label);
    }
  }
  if (dependencySet.has("fastapi")) frameworkSet.add("FastAPI");
  if (dependencySet.has("django")) frameworkSet.add("Django");
  if (dependencySet.has("flask")) frameworkSet.add("Flask");
  if (dependencySet.has("pytorch") || dependencySet.has("torch")) frameworkSet.add("PyTorch");
  if (dependencySet.has("tensorflow")) frameworkSet.add("TensorFlow");
  if (dependencySet.has("scikit-learn")) frameworkSet.add("scikit-learn");
  if (dependencySet.has("pydantic")) frameworkSet.add("Pydantic");
  if (dependencySet.has("sqlalchemy")) frameworkSet.add("SQLAlchemy");
  if (dependencySet.has("celery")) frameworkSet.add("Celery");

  const pathCorpus = files.map((f) => f.path.toLowerCase()).join("\n");
  const sourceCorpus = sourceChunks.join("\n").toLowerCase();
  const docsCorpus = (readme || "").toLowerCase();
  const combinedSourceAndPaths = `${pathCorpus}\n${sourceCorpus}`;

  // Identify architectural patterns verified in source/paths
  const architecturePatterns: string[] = [];
  if (/src\/app\/.*page\.tsx|app\/.*page\.tsx/.test(pathCorpus)) {
    architecturePatterns.push("Next.js App Router");
  }
  if (/\/api\/|route\.ts|routes\/|controllers\//.test(pathCorpus) || endpoints.length > 0) {
    architecturePatterns.push("REST / API Route Layer");
  }
  if (/schema\.prisma|\.sql$|migrations\/|drizzle/.test(combinedSourceAndPaths)) {
    architecturePatterns.push("Schema-Driven Data Modeling");
  }
  if (/dockerfile|docker-compose/.test(pathCorpus)) {
    architecturePatterns.push("Containerized Deployment");
  }
  if (/\.github\/workflows|gitlab-ci|circleci/.test(pathCorpus)) {
    architecturePatterns.push("Automated CI/CD");
  }
  if (/__tests__|\.test\.|\.spec\.|pytest/.test(pathCorpus)) {
    architecturePatterns.push("Automated Testing");
  }
  if (/pnpm-workspace|turbo\.json|lerna\.json|packages\/|apps\//.test(pathCorpus)) {
    architecturePatterns.push("Monorepo / Workspace Architecture");
  }
  if (/service.?worker|sw\.js|indexeddb|manifest\.json/.test(combinedSourceAndPaths)) {
    architecturePatterns.push("Offline / PWA Capabilities");
  }
  if (/createhash|sha-?256|hmac|bcrypt|argon2|scrypt|crypto\.subtle/.test(sourceCorpus)) {
    architecturePatterns.push("Cryptographic / Integrity Controls");
  }
  if (/ratelimit|rate.?limit|sliding.?window|helmet|sanitize|redact/.test(sourceCorpus)) {
    architecturePatterns.push("Security Hardening & Validation");
  }

  // Distinguish README-only claims vs verified source implementations
  const documentedOnlyMentions: string[] = [];
  for (const check of CLAIM_CHECKS) {
    if (check.regex.test(docsCorpus) && !check.sourceRegex.test(combinedSourceAndPaths)) {
      documentedOnlyMentions.push(check.label);
    }
  }

  // Extract planned/roadmap mentions from README
  const plannedMentions = extractPlannedMentions(readme);

  return {
    totalFilesScanned: files.length,
    sourceFilesAnalyzed,
    symbolsExtracted: symbols.slice(0, 80),
    endpointsDetected: endpoints.slice(0, 40),
    dependencies: dedupedDeps.slice(0, 80),
    devDependencies: dedupedDevDeps.slice(0, 60),
    frameworks: Array.from(frameworkSet).slice(0, 20),
    documentedOnlyMentions,
    plannedMentions,
    secretsRedacted,
    architecturePatterns,
    sourceCorpus,
    pathCorpus,
    docsCorpus,
    dependencySet,
  };
}

function extractTsJsSymbols(
  filePath: string,
  content: string,
  symbols: CodeSymbol[],
  endpoints: DetectedEndpoint[]
) {
  const lines = content.split(/\r?\n/);
  const isApiRoute = /\/api\/|route\.(ts|js)$/.test(filePath);

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;

    // Next.js App Router HTTP verb handlers
    if (isApiRoute) {
      const nextRoute = line.match(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/);
      if (nextRoute) {
        const routePath = "/" + filePath
          .replace(/^.*\/app\//, "")
          .replace(/\/route\.(ts|js)$/, "")
          .replace(/route\.(ts|js)$/, "");
        endpoints.push({ method: nextRoute[1], path: routePath || "/api", filePath, line: lineNum });
        symbols.push({ name: nextRoute[1], kind: "route", filePath, line: lineNum, signature: line.trim().slice(0, 100) });
        return;
      }
    }

    // Express / Fastify / Hono route registration
    const expressRoute = line.match(/\b(?:app|router|server)\.(get|post|put|patch|delete)\(\s*["'`]([^"'`]+)["'`]/i);
    if (expressRoute) {
      endpoints.push({
        method: expressRoute[1].toUpperCase(),
        path: expressRoute[2],
        filePath,
        line: lineNum,
      });
    }

    // Exported functions
    const fnMatch = line.match(/^export\s+(?:default\s+)?(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\(/);
    if (fnMatch) {
      symbols.push({
        name: fnMatch[1],
        kind: "function",
        filePath,
        line: lineNum,
        signature: line.trim().slice(0, 100),
      });
      return;
    }

    // Exported classes
    const classMatch = line.match(/^export\s+(?:default\s+)?class\s+([A-Za-z0-9_]+)/);
    if (classMatch) {
      symbols.push({ name: classMatch[1], kind: "class", filePath, line: lineNum });
      return;
    }

    // Exported interfaces / types
    const ifaceMatch = line.match(/^export\s+(interface|type)\s+([A-Za-z0-9_]+)/);
    if (ifaceMatch) {
      symbols.push({
        name: ifaceMatch[2],
        kind: ifaceMatch[1] === "interface" ? "interface" : "type",
        filePath,
        line: lineNum,
      });
    }
  });
}

function extractPythonSymbols(
  filePath: string,
  content: string,
  symbols: CodeSymbol[],
  endpoints: DetectedEndpoint[]
) {
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const routeMatch = line.match(/@(?:app|router)\.(get|post|put|patch|delete)\(\s*["']([^"']+)["']/i);
    if (routeMatch) {
      endpoints.push({ method: routeMatch[1].toUpperCase(), path: routeMatch[2], filePath, line: lineNum });
    }
    const fnMatch = line.match(/^(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
    if (fnMatch && !fnMatch[1].startsWith("_")) {
      symbols.push({ name: fnMatch[1], kind: "function", filePath, line: lineNum });
    }
    const clsMatch = line.match(/^class\s+([A-Za-z_][A-Za-z0-9_]*)/);
    if (clsMatch) {
      symbols.push({ name: clsMatch[1], kind: "class", filePath, line: lineNum });
    }
  });
}

function extractGoSymbols(
  filePath: string,
  content: string,
  symbols: CodeSymbol[],
  endpoints: DetectedEndpoint[]
) {
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const fnMatch = line.match(/^func\s+(?:\([^)]*\)\s*)?([A-Z][A-Za-z0-9_]*)\s*\(/);
    if (fnMatch) {
      symbols.push({ name: fnMatch[1], kind: "function", filePath, line: lineNum });
    }
    const routeMatch = line.match(/\.(GET|POST|PUT|PATCH|DELETE|HandleFunc)\(\s*["']([^"']+)["']/);
    if (routeMatch) {
      endpoints.push({ method: routeMatch[1], path: routeMatch[2], filePath, line: lineNum });
    }
  });
}

function extractRustSymbols(filePath: string, content: string, symbols: CodeSymbol[]) {
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const fnMatch = line.match(/^pub\s+(?:async\s+)?fn\s+([a-zA-Z0-9_]+)/);
    if (fnMatch) {
      symbols.push({ name: fnMatch[1], kind: "function", filePath, line: lineNum });
    }
    const structMatch = line.match(/^pub\s+struct\s+([A-Za-z0-9_]+)/);
    if (structMatch) {
      symbols.push({ name: structMatch[1], kind: "class", filePath, line: lineNum });
    }
  });
}

function extractPrismaModels(filePath: string, content: string, symbols: CodeSymbol[]) {
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const m = line.match(/^model\s+([A-Za-z0-9_]+)\s*\{/);
    if (m) {
      symbols.push({ name: m[1], kind: "interface", filePath, line: idx + 1 });
    }
  });
}

function extractPlannedMentions(readme: string | null): string[] {
  if (!readme) return [];
  const planned: string[] = [];
  const lines = readme.split(/\r?\n/);
  let inRoadmap = false;

  for (const line of lines) {
    if (/^#{1,4}\s+.*(roadmap|future|planned|todo|coming soon)/i.test(line)) {
      inRoadmap = true;
      continue;
    }
    if (/^#{1,4}\s+/.test(line)) {
      inRoadmap = false;
      continue;
    }
    if (inRoadmap) {
      const bullet = line.match(/^\s*(?:[-*]|\d+\.)\s+(?:\[\s\]\s*)?(.+)$/);
      if (bullet) {
        const clean = bullet[1].replace(/[`*_]/g, "").trim().slice(0, 80);
        if (clean.length >= 6 && planned.length < 6) {
          planned.push(clean);
        }
      }
    }
  }
  return planned;
}
