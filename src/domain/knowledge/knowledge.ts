import type { XimConfig } from "../setup/config.js";

export const KNOWLEDGE_CATEGORIES = [
  "anti-slop",
  "architecture",
  "design-pattern",
  "framework",
  "language",
  "naming",
  "principle",
  "testing",
  "workflow",
  "general",
] as const;

export type KnowledgeCategory = (typeof KNOWLEDGE_CATEGORIES)[number];

const KNOWLEDGE_CATEGORY_SET: ReadonlySet<string> = new Set(KNOWLEDGE_CATEGORIES);

const PLAYBOOK_SLUG_ALIASES: Readonly<Record<string, string>> = {
  ts: "typescript-best-practices",
  typescript: "typescript-best-practices",
  java: "java-best-practices",
  py: "python-best-practices",
  python: "python-best-practices",
  go: "go-best-practices",
  golang: "go-best-practices",
  rs: "rust-best-practices",
  rust: "rust-best-practices",
  vue: "vue-best-practices",
  vue3: "vue-best-practices",
  nuxt: "vue-best-practices",
  angular: "angular-best-practices",
  react: "react-nextjs-best-practices",
  next: "react-nextjs-best-practices",
  nextjs: "react-nextjs-best-practices",
  nest: "nestjs-best-practices",
  nestjs: "nestjs-best-practices",
  express: "express-hono-best-practices",
  hono: "express-hono-best-practices",
  spring: "spring-boot-best-practices",
  "spring-boot": "spring-boot-best-practices",
  fastapi: "fastapi-best-practices",
  "go-http": "go-http-frameworks-best-practices",
  gin: "go-http-frameworks-best-practices",
  naming: "naming-conventions",
  tdd: "tdd-and-testing",
  testing: "tdd-and-testing",
  git: "git-workflow",
  "clean-code": "clean-code-architecture",
  architecture: "clean-code-architecture",
  styles: "architectural-styles",
  "anti-slop": "anti-slop-guardrails",
  guardrails: "anti-slop-guardrails",
  patterns: "design-pattern-selector",
  gof: "design-pattern-selector",
  creational: "creational-patterns",
  structural: "structural-patterns",
  behavioral: "behavioral-patterns",
  principles: "engineering-principles",
  bootstrap: "project-bootstrap",
  debt: "technical-debt-management",
  requirements: "requirements-and-sdlc",
  req: "requirements-and-sdlc",
  srs: "requirements-and-sdlc",
  sdlc: "requirements-and-sdlc",
  nfr: "requirements-and-sdlc",
  adr: "requirements-and-sdlc",
};

export const resolvePlaybookSlugAlias = (rawSlug: string): string => {
  const normalized = rawSlug.trim().toLowerCase();
  return PLAYBOOK_SLUG_ALIASES[normalized] ?? normalized;
};

export const isKnowledgeCategory = (value: string): value is KnowledgeCategory => {
  return KNOWLEDGE_CATEGORY_SET.has(value);
};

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
