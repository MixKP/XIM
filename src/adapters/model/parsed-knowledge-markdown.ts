import type { KnowledgeCategory, PatternRule } from "../../domain/model/knowledge.js";

export interface ParsedKnowledgeMarkdown {
  readonly title: string;
  readonly category: KnowledgeCategory;
  readonly tags: readonly string[];
  readonly summary: string;
  readonly isCore: boolean;
  readonly hasFrontmatter: boolean;
  readonly hasExplicitTitle: boolean;
  readonly hasValidCategory: boolean;
  readonly patterns: readonly PatternRule[];
  readonly body: string;
}
