/**
 * Multi-Repository Intelligence & Version Diffing
 * Finds verified shared dependencies, architectural patterns, overlapping article
 * topics, and cross-project content opportunities across completed analyses.
 */

import type { AnalysisJob, AnalysisVersionDiff, CrossRepoInsight } from "../types";
import { generateId } from "../utils";

export function computeCrossRepoInsights(jobs: AnalysisJob[]): CrossRepoInsight[] {
  const completed = jobs.filter((j) => j.status === "COMPLETED");
  if (completed.length < 2) return [];

  // Deduplicate by repository URL (use latest completed job per repo)
  const latestByRepo = new Map<string, AnalysisJob>();
  for (const job of completed) {
    const key = (job.repositoryMeta?.fullName || job.repositoryUrl).toLowerCase();
    const existing = latestByRepo.get(key);
    if (!existing || new Date(job.startedAt) > new Date(existing.startedAt)) {
      latestByRepo.set(key, job);
    }
  }

  const uniqueJobs = Array.from(latestByRepo.values());
  if (uniqueJobs.length < 2) return [];

  const insights: CrossRepoInsight[] = [];

  // 1. Shared architectural patterns
  const patternMap = new Map<string, string[]>();
  for (const job of uniqueJobs) {
    const repoName = job.repositoryMeta?.fullName || job.repositoryUrl;
    for (const pattern of job.intelligenceSummary?.architecturePatterns || []) {
      const list = patternMap.get(pattern) || [];
      if (!list.includes(repoName)) list.push(repoName);
      patternMap.set(pattern, list);
    }
  }

  for (const [pattern, repos] of Array.from(patternMap.entries())) {
    if (repos.length >= 2) {
      insights.push({
        id: generateId(),
        kind: "shared_pattern",
        title: `Shared Architecture: ${pattern}`,
        description: `Verified in ${repos.length} analyzed repositories — strong candidate for a comparative or cross-project engineering article.`,
        repositories: repos,
        evidence: [`Pattern "${pattern}" detected across ${repos.join(", ")}`],
      });
    }
  }

  // 2. Shared verified dependencies/frameworks
  const fwMap = new Map<string, string[]>();
  for (const job of uniqueJobs) {
    const repoName = job.repositoryMeta?.fullName || job.repositoryUrl;
    for (const fw of job.intelligenceSummary?.frameworks || []) {
      const list = fwMap.get(fw) || [];
      if (!list.includes(repoName)) list.push(repoName);
      fwMap.set(fw, list);
    }
  }

  const sharedFrameworks = Array.from(fwMap.entries()).filter(([, repos]) => repos.length >= 2);
  if (sharedFrameworks.length > 0) {
    const topShared = sharedFrameworks.slice(0, 6);
    insights.push({
      id: generateId(),
      kind: "shared_dependency",
      title: `Shared Technology Stack (${topShared.map(([fw]) => fw).join(", ")})`,
      description: `These frameworks appear in multiple repositories' manifests, enabling reusable playbook articles.`,
      repositories: Array.from(new Set(topShared.flatMap(([, repos]) => repos))),
      evidence: topShared.map(([fw, repos]) => `${fw}: ${repos.join(", ")}`),
    });
  }

  // 3. Duplicate / overlapping article topics across repos
  const keywordMap = new Map<string, Array<{ repo: string; title: string }>>();
  for (const job of uniqueJobs) {
    const repoName = job.repositoryMeta?.fullName || job.repositoryUrl;
    for (const opp of job.opportunities) {
      const kw = opp.primaryKeyword.toLowerCase().trim();
      const list = keywordMap.get(kw) || [];
      if (!list.some((item) => item.repo === repoName)) {
        list.push({ repo: repoName, title: opp.title });
      }
      keywordMap.set(kw, list);
    }
  }

  for (const [kw, entries] of Array.from(keywordMap.entries())) {
    if (entries.length >= 2) {
      insights.push({
        id: generateId(),
        kind: "overlapping_topic",
        title: `Overlapping Topic: "${kw}"`,
        description: `Multiple repositories surface the same target keyword. Consolidate into one definitive guide referencing both implementations to avoid keyword cannibalization.`,
        repositories: entries.map((e) => e.repo),
        evidence: entries.map((e) => `${e.repo}: ${e.title}`),
      });
    }
  }

  // 4. Cross-project comparative article suggestion when repos have distinct patterns
  if (uniqueJobs.length >= 2 && sharedFrameworks.length >= 1) {
    const repos = uniqueJobs.slice(0, 3).map((j) => j.repositoryMeta?.name || j.repositoryUrl);
    insights.push({
      id: generateId(),
      kind: "cross_project_article",
      title: `Comparative Technical Analysis: Patterns Across ${repos.join(" & ")}`,
      description: `Grounded in verified overlapping frameworks across your repositories — contrast design trade-offs without inventing unsupported links.`,
      repositories: uniqueJobs.slice(0, 3).map((j) => j.repositoryMeta?.fullName || j.repositoryUrl),
      evidence: sharedFrameworks.slice(0, 3).map(([fw, r]) => `Shared ${fw} across ${r.join(", ")}`),
    });
  }

  return insights.slice(0, 12);
}

/**
 * Compares two analysis jobs to show added, removed, and unchanged opportunities.
 */
export function compareAnalysisJobs(base: AnalysisJob, compare: AnalysisJob): AnalysisVersionDiff {
  const baseMap = new Map(base.opportunities.map((o) => [o.primaryKeyword.toLowerCase().trim(), o]));
  const compareMap = new Map(compare.opportunities.map((o) => [o.primaryKeyword.toLowerCase().trim(), o]));

  const added = compare.opportunities.filter((o) => !baseMap.has(o.primaryKeyword.toLowerCase().trim()));
  const removed = base.opportunities.filter((o) => !compareMap.has(o.primaryKeyword.toLowerCase().trim()));
  const unchanged = compare.opportunities.filter((o) => baseMap.has(o.primaryKeyword.toLowerCase().trim()));

  return {
    baseJobId: base.id,
    compareJobId: compare.id,
    baseRepo: base.repositoryMeta?.fullName || base.repositoryUrl,
    compareRepo: compare.repositoryMeta?.fullName || compare.repositoryUrl,
    baseCommit: base.commitSha,
    compareCommit: compare.commitSha,
    added,
    removed,
    unchanged,
  };
}
