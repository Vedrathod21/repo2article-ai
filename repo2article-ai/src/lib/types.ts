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

export type AnalysisJobStatus =
  | "PENDING"
  | "CONNECTING"
  | "FETCHING_METADATA"
  | "SCANNING_FILES"
  | "ANALYZING_CODE"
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
  content?: string; // only for key files
  hash?: string;
}

export interface CodeSymbol {
  name: string;
  kind: "function" | "class" | "interface" | "type" | "module" | "export";
  filePath: string;
  line?: number;
  signature?: string;
}

export interface ImplementationEvidence {
  filePath: string;
  symbolName?: string;
  evidenceType: "source" | "config" | "test" | "docs" | "dependency";
  explanation: string;
  confidence: number; // 0-1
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
  technicalLimitations?: string[];
  scores?: {
    technicalValue: number;
    implementationEvidence: number;
    seoOpportunity: number;
    originality: number;
    portfolioValue: number;
  };
}

export interface AnalysisJob {
  id: string;
  repositoryUrl: string;
  repositoryMeta?: RepositoryMeta;
  status: AnalysisJobStatus;
  progressStage: string;
  progressPercent: number;
  opportunities: ArticleOpportunity[];
  error?: string;
  startedAt: string;
  completedAt?: string;
  commitSha?: string;
}

export interface DashboardStats {
  totalRepositories: number;
  totalOpportunities: number;
  advancedArticles: number;
  expertArticles: number;
  recentAnalyses: AnalysisJob[];
}

export interface SeoResearch {
  keyword: string;
  searchIntent: string;
  metricSource: "estimated" | "verified";
  searchVolume?: number | null;
  keywordDifficulty?: number | null;
  notes?: string;
}
