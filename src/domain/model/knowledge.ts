export const KNOWLEDGE_CATEGORIES = [
  "anti-slop",
  "architecture",
  "design-pattern",
  "framework",
  "language",
  "naming",
  "owasp",
  "principle",
  "testing",
  "workflow",
  "general",
] as const;

export type KnowledgeCategory = (typeof KNOWLEDGE_CATEGORIES)[number];

export interface OwaspPlaybookCoordinates {
  readonly rank: number;
  readonly year: number;
}

export interface OwaspGroupFilter {
  readonly year?: number;
}

export interface PatternRule {
  readonly patternName: string;
  readonly classification?: string;
  readonly problemSignals: readonly string[];
  readonly whenToUse: string;
  readonly stopRule: string;
}

export interface KnowledgeSummary {
  readonly slug: string;
  readonly title: string;
  readonly category: KnowledgeCategory;
  readonly tags: readonly string[];
  readonly summary: string;
  readonly isCore: boolean;
  readonly sourcePath: string;
}

export interface KnowledgeEntry extends KnowledgeSummary {
  readonly content: string;
  readonly rawMarkdown: string;
  readonly patterns: readonly PatternRule[];
}

export interface KnowledgeSearchQuery {
  readonly query?: string;
  readonly category?: KnowledgeCategory;
  readonly tag?: string;
  readonly onlyCore?: boolean;
}

export interface PatternRecommendation {
  readonly patternName: string;
  readonly classification?: string;
  readonly matchedSignals: readonly string[];
  readonly whenToUse: string;
  readonly stopRule: string;
  readonly sourceSlug: string;
  readonly score: number;
}

export interface PatternSearchOptions {
  readonly problemDescription: string;
  readonly languageSlugs?: readonly string[];
  readonly frameworkSlugs?: readonly string[];
}

export interface KnowledgeAuditIssue {
  readonly slug: string;
  readonly sourcePath: string;
  readonly severity: "error" | "warning";
  readonly message: string;
}
