/**
 * Simulation & Operational Risk Scenario Engine
 * Generates grounded what-if scenarios based on actual workspace configuration
 * and analyzed repository signals (never fabricates measurements).
 */

import type { AnalysisJob } from "../types";

export interface RiskScenario {
  id: string;
  title: string;
  severity: "low" | "medium" | "high";
  status: "mitigated" | "attention" | "active-risk";
  startingCondition: string;
  possibleFailure: string;
  mitigation: string;
  recoveryStrategy: string;
}

export function buildOperationalScenarios(params: {
  jobs: AnalysisJob[];
  githubTokenConfigured: boolean;
  aiProviderConfigured: boolean;
  databaseConfigured: boolean;
  demoModeForced: boolean;
}): RiskScenario[] {
  const {
    jobs,
    githubTokenConfigured,
    aiProviderConfigured,
    databaseConfigured,
    demoModeForced,
  } = params;

  const docsOnlyCount = jobs.reduce(
    (sum, j) => sum + (j.intelligenceSummary?.documentedOnlyMentions.length || 0),
    0
  );
  const secretsRedacted = jobs.reduce(
    (sum, j) => sum + (j.intelligenceSummary?.secretsRedacted || 0),
    0
  );

  return [
    {
      id: "github-rate-limit",
      title: "GitHub API Rate-Limit Exhaustion",
      severity: githubTokenConfigured ? "low" : "high",
      status: githubTokenConfigured ? "mitigated" : "attention",
      startingCondition: githubTokenConfigured
        ? "Server-side GITHUB_TOKEN is configured for authenticated requests."
        : "Unauthenticated GitHub API requests share a strict hourly IP quota.",
      possibleFailure:
        "Live repository scanning returns HTTP 403/429 before fetching source files.",
      mitigation:
        "Commit-SHA caching skips unchanged repos; set GITHUB_TOKEN on the server for higher limits.",
      recoveryStrategy:
        "Retry after rate-limit reset, enable cached snapshots, or inspect the offline sample mode.",
    },
    {
      id: "ephemeral-storage",
      title: "In-Memory State Reset on Restart",
      severity: databaseConfigured ? "low" : "medium",
      status: databaseConfigured ? "mitigated" : "attention",
      startingCondition: databaseConfigured
        ? "DATABASE_URL is configured for persistent storage."
        : "Workspace currently uses globalThis in-memory storage (MVP mode).",
      possibleFailure:
        "Container restart or idle sleep clears analysis history, drafts, and roadmap items.",
      mitigation:
        "Export important reports/drafts as DOCX, Markdown, HTML, CSV, or JSON; Prisma schema is ready for PostgreSQL.",
      recoveryStrategy:
        "Provision Cloud SQL / PostgreSQL and switch store adapters to Prisma models.",
    },
    {
      id: "prompt-injection",
      title: "Malicious README / Prompt Injection",
      severity: "low",
      status: "mitigated",
      startingCondition:
        "External repository READMEs and code comments are treated as untrusted input.",
      possibleFailure:
        "Crafted repository text tries to override AI instructions or leak environment secrets.",
      mitigation:
        "Deterministic static parsing never executes repo code; optional LLM enrichment fences untrusted data strictly and validates JSON schema.",
      recoveryStrategy:
        "Reject malformed model outputs and fall back to the deterministic evidence-grounded composer.",
    },
    {
      id: "readme-claim-drift",
      title: "README-Only / Unverified Feature Claims",
      severity: docsOnlyCount > 0 ? "medium" : "low",
      status: docsOnlyCount > 0 ? "attention" : "mitigated",
      startingCondition: `${docsOnlyCount} documented-only mention(s) flagged across current jobs.`,
      possibleFailure:
        "Publishing tutorials for features listed only in docs damages technical credibility.",
      mitigation:
        "Code intelligence verifies claims against source files & manifests; unverified mentions are separated as DOCUMENTED_ONLY/PLANNED.",
      recoveryStrategy:
        "Verify source implementation directly via GitHub blob links before changing article status to Ready.",
    },
    {
      id: "secret-exposure",
      title: "Accidental Secret Exposure in Analyzed Repos",
      severity: secretsRedacted > 0 ? "medium" : "low",
      status: "mitigated",
      startingCondition: `${secretsRedacted} secret pattern(s) automatically redacted so far.`,
      possibleFailure:
        "API keys or tokens inside fetched files could leak into UI snapshots or exported articles.",
      mitigation:
        "Automated secret redaction scrubs tokens, keys, and private key blocks immediately after fetch.",
      recoveryStrategy:
        "Rotate any real credential discovered in an external repository immediately.",
    },
    {
      id: "runtime-mode",
      title: demoModeForced ? "DEMO_MODE Forced Active" : "Live Analysis Mode Active",
      severity: demoModeForced ? "medium" : "low",
      status: demoModeForced ? "attention" : "mitigated",
      startingCondition: demoModeForced
        ? "Environment variable DEMO_MODE=true forces offline sample analysis."
        : aiProviderConfigured
        ? "Live GitHub scanning and optional AI enrichment are enabled."
        : "Live GitHub scanning active with deterministic static engine.",
      possibleFailure:
        "Users testing real repositories receive sample repo analysis while DEMO_MODE=true.",
      mitigation:
        "Every job transparently displays Live vs Demo Sample mode in History and Opportunities.",
      recoveryStrategy:
        "Unset DEMO_MODE in server environment variables to scan real public GitHub repositories.",
    },
  ];
}
