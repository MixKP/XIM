import type { XimConfig } from "../setup/setup-config.model.js";
import type {
  KnowledgeAuditIssue,
  KnowledgeEntry,
  KnowledgeSearchQuery,
  KnowledgeSummary,
  PatternRecommendation,
  PatternSearchOptions,
} from "./knowledge.model.js";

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
