/**
 * Repo2Article AI — Core Domain Types
 * Evidence-based technical content discovery
 */

export type ArticleType =
  | "Technical Tutorial"
  | "Architecture Deep Dive"
  | "Engineering Case Study"
  | "Implementation Guide"
  | "Performance Optimization"
  | "AI/ML Engineering"
  | "System Design"
  | "Research & Experimentation"
  | "Security Engineering"
  | "Developer Experience"
  | "Comparative Technical Analysis"
  | "Troubleshooting & Lessons Learned";

export type Difficulty = "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXPERT";

export type EvidenceStatus =
  | "IMPLEMENTED"
  | "PARTIALLY_IMPLEMENTED"
  | "DOCUMENTED_ONLY"
  | "PLANNED";

export type SearchIntentCategory =
  | "Informational"
  | "Tutorial"
  | "Architectural"
  | "Comparison"
  | "Troubleshooting";

export type AnalysisJobStatus =
  | "PENDING"
  | "CONNECTING"
  | "FETCHING_METADATA"
  | "SCANNING_FILES"
  | "ANALYZING_CODE"
  | "IDENTIFYING_IMPLEMENTATIONS"
  | "DISCOVERING_OPPORTUNITIES"
  | "RESEARCHING_SEO"
  | "CLASSIFYING"
  | "COMPLETED"
  | "FAILED";

export interface RepositoryMeta {
  id: string;
  name: string;
  fullName: string;
  url: string;
  description: string | null;
  defaultBranch: string;
  language: string | null;
  languages: Record<string, number>;
  stars: number;
  forks: number;
  topics: string[];
  license: string | null;
  createdAt: string;
  updatedAt: string;
  commitSha: string;
  isPrivate: boolean;
}

export interface SourceFile {
  path: string;
  language: string | null;
  size: number;
  content?: string;
  hash?: string;
}

export interface CodeSymbol {
  name: string;
  kind: "function" | "class" | "interface" | "type" | "route" | "module" | "export";
  filePath: string;
  line?: number;
  signature?: string;
}

export interface DetectedEndpoint {
  method: string;
  path: string;
  filePath: string;
  line?: number;
}

export interface ImplementationEvidence {
  filePath: string;
  symbolName?: string;
  line?: number;
  evidenceType: "source" | "config" | "test" | "docs" | "dependency";
  explanation: string;
  confidence: number; // 0-1
  url?: string;
}

export interface OpportunityScores {
  technicalValue: number;
  implementationEvidence: number;
  seoOpportunity: number;
  originality: number;
  portfolioValue: number;
}

export interface SeoResearch {
  keyword: string;
  secondaryKeywords?: string[];
  searchIntent: string;
  intentCategory: SearchIntentCategory;
  metricSource: "estimated" | "verified";
  competitionNote: string;
  searchVolume?: number | null;
  keywordDifficulty?: number | null;
  metricVerifiedAt?: string | null;
  notes?: string;
}

export interface ArticleOpportunity {
  id: string;
  title: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  articleType: ArticleType;
  difficulty: Difficulty;
  searchIntent: string;
  technicalSummary: string;
  evidenceStatus: EvidenceStatus;
  confidence: number;
  evidence: ImplementationEvidence[];
  suggestedOutline?: string[];
  recommendedDiagrams?: string[];
  potentialScreenshots?: string[];
  technicalLimitations?: string[];
  githubReferences?: Array<{ label: string; url: string; filePath: string }>;
  seoResearch?: SeoResearch;
  scores?: OpportunityScores;
}

export interface RepositoryIntelligenceSummary {
  totalFilesScanned: number;
  sourceFilesAnalyzed: number;
  symbolsExtracted: CodeSymbol[];
  endpointsDetected: DetectedEndpoint[];
  dependencies: string[];
  devDependencies: string[];
  frameworks: string[];
  documentedOnlyMentions: string[];
  plannedMentions: string[];
  secretsRedacted: number;
  architecturePatterns: string[];
}

export interface AnalysisJob {
  id: string;
  repositoryUrl: string;
  repositoryMeta?: RepositoryMeta;
  status: AnalysisJobStatus;
  progressStage: string;
  progressPercent: number;
  opportunities: ArticleOpportunity[];
  intelligenceSummary?: RepositoryIntelligenceSummary;
  error?: string;
  startedAt: string;
  completedAt?: string;
  commitSha?: string;
  isCached?: boolean;
  cachedFromJobId?: string;
  mode?: "live" | "demo";
  stageLog?: Array<{ stage: string; timestamp: string }>;
}

export interface DashboardStats {
  totalRepositories: number;
  totalUniqueRepositories: number;
  totalOpportunities: number;
  verifiedOpportunities: number;
  advancedArticles: number;
  expertArticles: number;
  difficultyBreakdown: Record<Difficulty, number>;
  typeBreakdown: Array<{ type: string; count: number }>;
  recentAnalyses: AnalysisJob[];
}

export interface CrossRepoInsight {
  id: string;
  kind: "shared_dependency" | "shared_pattern" | "overlapping_topic" | "cross_project_article";
  title: string;
  description: string;
  repositories: string[];
  evidence: string[];
}

export interface AnalysisVersionDiff {
  baseJobId: string;
  compareJobId: string;
  baseRepo: string;
  compareRepo: string;
  baseCommit?: string;
  compareCommit?: string;
  added: ArticleOpportunity[];
  removed: ArticleOpportunity[];
  unchanged: ArticleOpportunity[];
}

export type ArticleLength = "concise" | "standard" | "deep-dive";
export type ArticleTone = "architectural" | "tutorial" | "pragmatic" | "editorial";
export type ArticleFormat = "guide" | "deep-dive" | "case-study" | "troubleshooting";
export type SeoLevel = "balanced" | "high" | "minimal";
export type ArticleDraftStatus = "draft" | "review" | "ready" | "published";

export interface ArticleWritingControls {
  length: ArticleLength;
  depth: Difficulty;
  audience: string;
  tone: ArticleTone;
  format: ArticleFormat;
  language: string;
  seoLevel: SeoLevel;
}

export interface ArticleSection {
  id: string;
  heading: string;
  content: string;
  kind: "intro" | "architecture" | "implementation" | "walkthrough" | "tradeoffs" | "limitations" | "faq" | "conclusion" | "custom";
}

export interface ArticleSeoMeta {
  seoTitle: string;
  metaDescription: string;
  slug: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  internalLinks: string[];
  externalReferences: Array<{ label: string; url: string }>;
}

export interface QualityAuditDimension {
  key: "evidence" | "readability" | "originality" | "structure" | "seo" | "completeness";
  label: string;
  score: number; // 0-100
  note: string;
}

export interface ArticleQualityAudit {
  overallScore: number; // 0-100
  wordCount: number;
  estimatedReadMinutes: number;
  evidenceCoverageRatio: number; // 0-1
  dimensions: QualityAuditDimension[];
  recommendations: string[];
  auditedAt: string;
}

export interface ArticleDraft {
  id: string;
  jobId: string;
  opportunityId: string;
  repositoryName: string;
  repositoryUrl: string;
  commitSha?: string;
  title: string;
  status: ArticleDraftStatus;
  controls: ArticleWritingControls;
  sections: ArticleSection[];
  seoMeta: ArticleSeoMeta;
  evidencePaths: string[];
  evidenceSymbols: string[];
  generationSource: "deterministic-evidence" | "llm-hybrid";
  audit: ArticleQualityAudit;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export type StrategyStage = "backlog" | "planned" | "drafting" | "review" | "published";
export type StrategyPriority = "high" | "medium" | "low";

export interface ContentStrategyItem {
  id: string;
  title: string;
  primaryKeyword: string;
  articleType: ArticleType;
  difficulty: Difficulty;
  repositoryName: string;
  jobId?: string;
  opportunityId?: string;
  draftId?: string;
  stage: StrategyStage;
  priority: StrategyPriority;
  targetDate?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContentGapItem {
  id: string;
  category: "endpoint" | "symbol" | "pattern" | "dependency" | "docs_only";
  label: string;
  reason: string;
  suggestedAngle: string;
  evidence: string;
}

export interface WorkspacePreferences {
  defaultLength: ArticleLength;
  defaultTone: ArticleTone;
  defaultDepth: Difficulty;
  defaultAudience: string;
  defaultSeoLevel: SeoLevel;
  defaultExportFormat: "markdown" | "html" | "json";
  useCommitCache: boolean;
}

