import type { XimConfig } from "../model/setup-config.js";
import type {
  KnowledgeAuditIssue,
  KnowledgeEntry,
  KnowledgeSearchQuery,
  KnowledgeSummary,
  PatternRecommendation,
  PatternSearchOptions,
} from "../model/knowledge.js";

export interface KnowledgeRepository {
  findSummaries(filter?: KnowledgeSearchQuery): Promise<readonly KnowledgeSummary[]>;
  findBySlug(slug: string): Promise<KnowledgeEntry | null>;
  findManyBySlugs(slugs: readonly string[]): Promise<readonly KnowledgeEntry[]>;
  recommendPatterns(
    search: string | PatternSearchOptions,
  ): Promise<readonly PatternRecommendation[]>;
  auditHealth(): Promise<readonly KnowledgeAuditIssue[]>;
}

export type KnowledgeRepositoryFactory = (config: XimConfig) => KnowledgeRepository;
