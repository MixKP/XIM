import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type {
  KnowledgeEntry,
  KnowledgeRepository,
  KnowledgeSearchQuery,
  KnowledgeSummary,
  PatternRecommendation,
} from "../domain/knowledge.js";
import { parseKnowledgeMarkdown } from "./frontmatter-parser.js";

function tokenizeText(input: string): string[] {
  return input
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2);
}

async function collectMarkdownFiles(directory: string): Promise<string[]> {
  let dirEntries;
  try {
    dirEntries = await readdir(directory, { withFileTypes: true });
  } catch {
    return [];
  }

  const collected: string[] = [];
  for (const entry of dirEntries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = await collectMarkdownFiles(fullPath);
      collected.push(...nested);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      collected.push(fullPath);
    }
  }
  return collected.sort((left, right) => left.localeCompare(right));
}

function toSummary(entry: KnowledgeEntry): KnowledgeSummary {
  return {
    slug: entry.slug,
    title: entry.title,
    category: entry.category,
    tags: entry.tags,
    summary: entry.summary,
    isCore: entry.isCore,
    sourcePath: entry.sourcePath,
  };
}

export class MarkdownKnowledgeRepository implements KnowledgeRepository {
  private readonly knowledgeDirs: readonly string[];

  public constructor(knowledgeDirs: readonly string[]) {
    this.knowledgeDirs = knowledgeDirs;
  }

  public async findSummaries(
    filter: KnowledgeSearchQuery = {},
  ): Promise<readonly KnowledgeSummary[]> {
    const entries = await this.loadAllEntries();
    const normalizedQuery = filter.query?.trim().toLowerCase();
    const normalizedTag = filter.tag?.trim().toLowerCase();

    return entries
      .filter((entry) => {
        if (filter.onlyCore === true && !entry.isCore) {
          return false;
        }
        if (filter.category !== undefined && entry.category !== filter.category) {
          return false;
        }
        if (
          normalizedTag !== undefined &&
          normalizedTag.length > 0 &&
          !entry.tags.some((tag) => tag.toLowerCase() === normalizedTag)
        ) {
          return false;
        }
        if (normalizedQuery !== undefined && normalizedQuery.length > 0) {
          const searchable = [entry.slug, entry.title, entry.summary, ...entry.tags]
            .join(" ")
            .toLowerCase();
          const queryTokens = tokenizeText(normalizedQuery);
          const isDirectMatch = searchable.includes(normalizedQuery);
          const isTokenMatch =
            queryTokens.length > 0 && queryTokens.every((token) => searchable.includes(token));
          return isDirectMatch || isTokenMatch;
        }
        return true;
      })
      .map(toSummary);
  }

  public async findBySlug(slug: string): Promise<KnowledgeEntry | null> {
    const entries = await this.loadAllEntries();
    const normalizedSlug = slug.trim().toLowerCase();
    return entries.find((entry) => entry.slug.toLowerCase() === normalizedSlug) ?? null;
  }

  public async findManyBySlugs(slugs: readonly string[]): Promise<readonly KnowledgeEntry[]> {
    const entries = await this.loadAllEntries();
    const entryMap = new Map(entries.map((entry) => [entry.slug.toLowerCase(), entry]));
    const matched: KnowledgeEntry[] = [];

    for (const slug of slugs) {
      const found = entryMap.get(slug.trim().toLowerCase());
      if (found !== undefined) {
        matched.push(found);
      }
    }
    return matched;
  }

  public async recommendPatterns(
    problemDescription: string,
  ): Promise<readonly PatternRecommendation[]> {
    const entries = await this.loadAllEntries();
    const problemLower = problemDescription.toLowerCase();
    const queryTokens = new Set(tokenizeText(problemDescription));

    const scored: PatternRecommendation[] = [];
    const fallbackAll: PatternRecommendation[] = [];

    for (const entry of entries) {
      for (const rule of entry.patterns) {
        let score = 0;
        const matchedSignals: string[] = [];

        const patternTokens = tokenizeText(rule.patternName);
        for (const token of patternTokens) {
          if (queryTokens.has(token)) {
            score += 4;
          }
        }

        for (const signal of rule.problemSignals) {
          const signalLower = signal.toLowerCase();
          const signalTokens = tokenizeText(signal);
          const overlapCount = signalTokens.filter((token) => queryTokens.has(token)).length;
          const isPhraseMatch = problemLower.includes(signalLower);

          if (isPhraseMatch || overlapCount > 0) {
            matchedSignals.push(signal);
            score += isPhraseMatch ? 6 : overlapCount * 2;
          }
        }

        const whenTokens = tokenizeText(rule.whenToUse);
        for (const token of whenTokens) {
          if (queryTokens.has(token)) {
            score += 1;
          }
        }

        if (rule.classification !== undefined) {
          const classificationTokens = tokenizeText(rule.classification);
          for (const token of classificationTokens) {
            if (queryTokens.has(token)) {
              score += 1;
            }
          }
        }

        const recommendation: PatternRecommendation = {
          patternName: rule.patternName,
          classification: rule.classification,
          matchedSignals,
          whenToUse: rule.whenToUse,
          stopRule: rule.stopRule,
          sourceSlug: entry.slug,
          score,
        };

        fallbackAll.push(recommendation);
        if (score > 0) {
          scored.push(recommendation);
        }
      }
    }

    if (scored.length > 0) {
      return scored.sort(
        (left, right) =>
          right.score - left.score || left.patternName.localeCompare(right.patternName),
      );
    }

    return fallbackAll.sort((left, right) => left.patternName.localeCompare(right.patternName));
  }

  private async loadAllEntries(): Promise<KnowledgeEntry[]> {
    const bySlug = new Map<string, KnowledgeEntry>();

    for (const dir of this.knowledgeDirs) {
      const files = await collectMarkdownFiles(dir);
      for (const filePath of files) {
        const slug = path.basename(filePath, ".md");
        const rawMarkdown = await readFile(filePath, "utf8");
        const parsed = parseKnowledgeMarkdown(rawMarkdown, slug);

        bySlug.set(slug, {
          slug,
          title: parsed.title,
          category: parsed.category,
          tags: parsed.tags,
          summary: parsed.summary,
          isCore: parsed.isCore,
          sourcePath: filePath,
          content: parsed.body,
          rawMarkdown,
          patterns: parsed.patterns,
        });
      }
    }

    return Array.from(bySlug.values()).sort((left, right) => {
      if (left.isCore !== right.isCore) {
        return left.isCore ? -1 : 1;
      }
      return left.slug.localeCompare(right.slug);
    });
  }
}
