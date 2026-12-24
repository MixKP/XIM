import type { Dirent } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { knowledgeService } from "../../domain/class/knowledge/knowledge-service.js";
import type {
  KnowledgeAuditIssue,
  KnowledgeEntry,
  KnowledgeSearchQuery,
  KnowledgeSummary,
  PatternRecommendation,
  PatternRule,
  PatternSearchOptions,
} from "../../domain/model/knowledge.js";
import type { KnowledgeRepository } from "../../domain/repository/knowledge-repository.js";
import { projectStackService } from "../../domain/class/knowledge/project-stack-service.js";
import { frontmatterParserService } from "../class/knowledge/frontmatter-parser-service.js";
import { markdownLintService } from "../class/knowledge/markdown-lint-service.js";

interface FileSnapshot {
  readonly filePath: string;
  readonly mtimeMs: number;
  readonly size: number;
}

interface LoadedKnowledgeRecord {
  readonly entry: KnowledgeEntry;
  readonly hasFrontmatter: boolean;
  readonly hasExplicitTitle: boolean;
  readonly hasValidCategory: boolean;
}

const STOP_WORDS: ReadonlySet<string> = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "been",
  "being",
  "but",
  "by",
  "can",
  "do",
  "does",
  "for",
  "from",
  "had",
  "has",
  "have",
  "how",
  "in",
  "into",
  "is",
  "it",
  "its",
  "may",
  "of",
  "on",
  "onto",
  "or",
  "our",
  "should",
  "so",
  "such",
  "than",
  "that",
  "the",
  "their",
  "them",
  "then",
  "there",
  "these",
  "they",
  "this",
  "those",
  "to",
  "too",
  "very",
  "was",
  "we",
  "were",
  "what",
  "when",
  "where",
  "which",
  "who",
  "whom",
  "why",
  "will",
  "with",
  "would",
  "you",
  "your",
]);

const normalizeSearchToken = (token: string): string => {
  if (token.length >= 6 && token.endsWith("ies")) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.length >= 6 && token.endsWith("ing")) {
    return token.slice(0, -3);
  }
  if (
    token.length >= 4 &&
    token.endsWith("s") &&
    !token.endsWith("ss") &&
    !token.endsWith("us") &&
    !token.endsWith("is") &&
    !token.endsWith("js") &&
    !token.endsWith("ts") &&
    !token.endsWith("rs")
  ) {
    return token.slice(0, -1);
  }
  return token;
};

const tokenizeText = (input: string): string[] => {
  return input
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2);
};

const tokenizeSearchTerms = (input: string): string[] => {
  return tokenizeText(input)
    .filter((token) => !STOP_WORDS.has(token))
    .map(normalizeSearchToken);
};

const collectMarkdownSnapshots = async (directory: string): Promise<FileSnapshot[]> => {
  let dirEntries: Dirent[];
  try {
    dirEntries = await readdir(directory, { withFileTypes: true });
  } catch {
    return [];
  }

  const collected: FileSnapshot[] = [];
  for (const entry of dirEntries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = await collectMarkdownSnapshots(fullPath);
      collected.push(...nested);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      const fileStats = await stat(fullPath);
      collected.push({
        filePath: fullPath,
        mtimeMs: fileStats.mtimeMs,
        size: fileStats.size,
      });
    }
  }
  return collected.sort((left, right) => left.filePath.localeCompare(right.filePath));
};

const toSummary = (entry: KnowledgeEntry): KnowledgeSummary => {
  return {
    slug: entry.slug,
    title: entry.title,
    category: entry.category,
    tags: entry.tags,
    summary: entry.summary,
    isCore: entry.isCore,
    sourcePath: entry.sourcePath,
  };
};

const matchesKnowledgeFilter = (entry: KnowledgeEntry, filter: KnowledgeSearchQuery): boolean => {
  if (filter.onlyCore === true && !entry.isCore) {
    return false;
  }
  if (filter.category !== undefined && entry.category !== filter.category) {
    return false;
  }

  const normalizedTag = filter.tag?.trim().toLowerCase();
  if (
    normalizedTag !== undefined &&
    normalizedTag.length > 0 &&
    !entry.tags.some((tag) => tag.toLowerCase() === normalizedTag)
  ) {
    return false;
  }

  const normalizedQuery = filter.query?.trim().toLowerCase();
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
};

const countMatchedTokens = (
  tokens: Iterable<string>,
  queryTokens: ReadonlySet<string>,
  weight: number,
): number => {
  let score = 0;
  for (const token of tokens) {
    if (queryTokens.has(token)) {
      score += weight;
    }
  }
  return score;
};

const scoreProblemSignals = (
  signals: readonly string[],
  problemLower: string,
  queryTokens: ReadonlySet<string>,
): { readonly score: number; readonly matchedSignals: string[] } => {
  let score = 0;
  const matchedSignals: string[] = [];

  for (const signal of signals) {
    const signalLower = signal.toLowerCase();
    const signalTerms = tokenizeSearchTerms(signal);
    const overlapCount = signalTerms.filter((token) => queryTokens.has(token)).length;
    const isPhraseMatch = problemLower.includes(signalLower);

    if (isPhraseMatch || overlapCount > 0) {
      matchedSignals.push(signal);
      score += isPhraseMatch ? 6 + overlapCount * 2 : overlapCount * 2;
    }
  }

  return { score, matchedSignals };
};

const scorePatternRule = (
  rule: PatternRule,
  sourceSlug: string,
  problemLower: string,
  queryTokens: ReadonlySet<string>,
): PatternRecommendation => {
  const signalResult = scoreProblemSignals(rule.problemSignals, problemLower, queryTokens);
  const nameScore = countMatchedTokens(tokenizeSearchTerms(rule.patternName), queryTokens, 4);
  const whenScore = countMatchedTokens(
    new Set(tokenizeSearchTerms(rule.whenToUse)),
    queryTokens,
    1,
  );
  const classificationScore =
    rule.classification !== undefined
      ? countMatchedTokens(tokenizeSearchTerms(rule.classification), queryTokens, 1)
      : 0;

  return {
    patternName: rule.patternName,
    classification: rule.classification,
    matchedSignals: signalResult.matchedSignals,
    whenToUse: rule.whenToUse,
    stopRule: rule.stopRule,
    sourceSlug,
    score: nameScore + signalResult.score + whenScore + classificationScore,
  };
};

const createAuditError = (entry: KnowledgeEntry, message: string): KnowledgeAuditIssue => {
  return {
    slug: entry.slug,
    sourcePath: entry.sourcePath,
    severity: "error",
    message,
  };
};

const auditRecordFrontmatterFields = (
  record: LoadedKnowledgeRecord,
  issues: KnowledgeAuditIssue[],
): void => {
  const { entry } = record;
  if (!record.hasExplicitTitle) {
    issues.push(createAuditError(entry, "Missing explicit 'title' in frontmatter."));
  }
  if (!record.hasValidCategory) {
    issues.push(createAuditError(entry, "Missing or invalid 'category' in frontmatter."));
  }
  if (entry.summary.trim().length === 0) {
    issues.push(createAuditError(entry, "Missing 'summary' in frontmatter."));
  }
  if (entry.tags.length === 0) {
    issues.push(createAuditError(entry, "Missing 'tags' in frontmatter."));
  }
  if (entry.content.trim().length === 0) {
    issues.push(createAuditError(entry, "Playbook markdown body is empty."));
  } else {
    issues.push(
      ...markdownLintService.lintPlaybookContent(entry.slug, entry.sourcePath, entry.rawMarkdown),
    );
  }
};

const auditPatternRuleFields = (
  entry: KnowledgeEntry,
  rule: PatternRule,
  issues: KnowledgeAuditIssue[],
): void => {
  if (!rule.classification || rule.classification.trim().length === 0) {
    issues.push(
      createAuditError(entry, `Pattern '${rule.patternName}' is missing 'classification'.`),
    );
  }
  if (rule.problemSignals.length === 0) {
    issues.push(
      createAuditError(entry, `Pattern '${rule.patternName}' has empty 'problemSignals'.`),
    );
  }
  if (rule.whenToUse.trim().length === 0) {
    issues.push(createAuditError(entry, `Pattern '${rule.patternName}' is missing 'whenToUse'.`));
  }
  if (rule.stopRule.trim().length === 0) {
    issues.push(createAuditError(entry, `Pattern '${rule.patternName}' is missing 'stopRule'.`));
  }
};

const auditSingleRecord = (record: LoadedKnowledgeRecord): KnowledgeAuditIssue[] => {
  const { entry } = record;
  const issues: KnowledgeAuditIssue[] = [];

  if (!record.hasFrontmatter) {
    issues.push(createAuditError(entry, "Missing YAML frontmatter block."));
    return issues;
  }

  auditRecordFrontmatterFields(record, issues);
  for (const rule of entry.patterns) {
    auditPatternRuleFields(entry, rule, issues);
  }

  return issues;
};

const resolveOwaspGroupEntries = (
  records: readonly LoadedKnowledgeRecord[],
  rawSlug: string,
): readonly KnowledgeEntry[] => {
  const groupFilter = knowledgeService.resolveOwaspGroupFilter(rawSlug);
  if (groupFilter === null) {
    return [];
  }
  return records
    .map((record) => record.entry)
    .filter((entry) => {
      const coords = knowledgeService.parseOwaspPlaybookSlug(entry.slug);
      if (entry.category !== "owasp" && coords === null) {
        return false;
      }
      return groupFilter.year === undefined || coords?.year === groupFilter.year;
    })
    .sort((left, right) => knowledgeService.compareOwaspSlugs(left.slug, right.slug));
};

const resolveExpandedEntriesForSlug = (
  records: readonly LoadedKnowledgeRecord[],
  entryMap: ReadonlyMap<string, KnowledgeEntry>,
  rawSlug: string,
): readonly KnowledgeEntry[] => {
  const owaspEntries = resolveOwaspGroupEntries(records, rawSlug);
  if (owaspEntries.length > 0) {
    return owaspEntries;
  }

  const groupSlugs = knowledgeService.resolvePlaybookGroupSlugs(rawSlug);
  if (groupSlugs !== null) {
    return groupSlugs
      .map((groupSlug) => entryMap.get(groupSlug))
      .filter((entry): entry is KnowledgeEntry => entry !== undefined);
  }

  const normalized = rawSlug.trim().toLowerCase();
  const found =
    entryMap.get(normalized) ?? entryMap.get(knowledgeService.resolvePlaybookSlugAlias(normalized));
  return found !== undefined ? [found] : [];
};

export class MarkdownKnowledgeRepository implements KnowledgeRepository {
  private readonly knowledgeDirs: readonly string[];
  private readonly coreSlugSet: ReadonlySet<string>;
  private cachedSnapshotKey: string | null = null;
  private cachedRecords: readonly LoadedKnowledgeRecord[] | null = null;

  public constructor(knowledgeDirs: readonly string[], corePlaybookSlugs: readonly string[] = []) {
    this.knowledgeDirs = knowledgeDirs;
    this.coreSlugSet = new Set(corePlaybookSlugs.map((slug) => slug.trim().toLowerCase()));
  }

  public async findSummaries(
    filter: KnowledgeSearchQuery = {},
  ): Promise<readonly KnowledgeSummary[]> {
    const records = await this.loadAllRecords();
    return records
      .map((record) => record.entry)
      .filter((entry) => matchesKnowledgeFilter(entry, filter))
      .map(toSummary);
  }

  public async findBySlug(slug: string): Promise<KnowledgeEntry | null> {
    const records = await this.loadAllRecords();
    const normalizedSlug = slug.trim().toLowerCase();
    const exactMatch = records.find((record) => record.entry.slug.toLowerCase() === normalizedSlug);
    if (exactMatch !== undefined) {
      return exactMatch.entry;
    }
    const resolvedAlias = knowledgeService.resolvePlaybookSlugAlias(normalizedSlug);
    return (
      records.find((record) => record.entry.slug.toLowerCase() === resolvedAlias)?.entry ?? null
    );
  }

  public async findManyBySlugs(slugs: readonly string[]): Promise<readonly KnowledgeEntry[]> {
    const records = await this.loadAllRecords();
    const entryMap = new Map(
      records.map((record) => [record.entry.slug.toLowerCase(), record.entry]),
    );
    const matched: KnowledgeEntry[] = [];
    const seenSlugs = new Set<string>();

    for (const slug of slugs) {
      const expandedEntries = resolveExpandedEntriesForSlug(records, entryMap, slug);
      for (const entry of expandedEntries) {
        if (!seenSlugs.has(entry.slug)) {
          seenSlugs.add(entry.slug);
          matched.push(entry);
        }
      }
    }
    return matched;
  }

  public async recommendPatterns(
    search: string | PatternSearchOptions,
  ): Promise<readonly PatternRecommendation[]> {
    const options: PatternSearchOptions =
      typeof search === "string" ? { problemDescription: search } : search;
    const problemLower = options.problemDescription.toLowerCase();
    const queryTokens = new Set(tokenizeSearchTerms(options.problemDescription));
    if (queryTokens.size === 0) {
      return [];
    }

    const records = await this.loadAllRecords();
    const activeLanguageSlugs = new Set(
      (options.languageSlugs ?? []).map((slug) => slug.trim().toLowerCase()),
    );
    const activeFrameworkSlugs = new Set(
      (options.frameworkSlugs ?? []).map((slug) => slug.trim().toLowerCase()),
    );
    const activeOwaspYear = knowledgeService.resolveActiveOwaspEditionYear(
      records.map((record) => record.entry.slug),
    );

    const eligibleEntries = records
      .map((record) => record.entry)
      .filter(
        (entry) =>
          projectStackService.isEntryCompatibleWithStack(
            entry,
            activeLanguageSlugs,
            activeFrameworkSlugs,
          ) &&
          knowledgeService.isOwaspSlugEligibleForRecommendation(
            entry.slug,
            activeOwaspYear,
            queryTokens,
          ),
      );

    const allRecommendations = eligibleEntries.flatMap((entry) =>
      entry.patterns.map((rule) => scorePatternRule(rule, entry.slug, problemLower, queryTokens)),
    );
    const matchedRecommendations = allRecommendations.filter((item) => item.score > 0);

    return matchedRecommendations.sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }
      const leftOwasp = knowledgeService.parseOwaspPlaybookSlug(left.sourceSlug);
      const rightOwasp = knowledgeService.parseOwaspPlaybookSlug(right.sourceSlug);
      if (leftOwasp !== null && rightOwasp !== null && leftOwasp.year !== rightOwasp.year) {
        return rightOwasp.year - leftOwasp.year;
      }
      return left.patternName.localeCompare(right.patternName);
    });
  }

  public async auditHealth(): Promise<readonly KnowledgeAuditIssue[]> {
    const records = await this.loadAllRecords();
    return records.flatMap(auditSingleRecord);
  }

  private async loadAllRecords(): Promise<readonly LoadedKnowledgeRecord[]> {
    const dirSnapshots: Array<{ readonly dir: string; readonly files: readonly FileSnapshot[] }> =
      [];

    for (const dir of this.knowledgeDirs) {
      const files = await collectMarkdownSnapshots(dir);
      dirSnapshots.push({ dir, files });
    }

    const snapshotKey = dirSnapshots
      .map(
        (group) =>
          `${group.dir}=>[${group.files.map((item) => `${item.filePath}:${item.mtimeMs}:${item.size}`).join("|")}]`,
      )
      .join(";");

    if (this.cachedSnapshotKey === snapshotKey && this.cachedRecords !== null) {
      return this.cachedRecords;
    }

    const bySlug = new Map<string, LoadedKnowledgeRecord>();
    for (const group of dirSnapshots) {
      for (const fileSnapshot of group.files) {
        const slug = path.basename(fileSnapshot.filePath, ".md");
        const rawMarkdown = await readFile(fileSnapshot.filePath, "utf8");
        const parsed = frontmatterParserService.parseKnowledgeMarkdown(rawMarkdown, slug);

        bySlug.set(slug, {
          hasFrontmatter: parsed.hasFrontmatter,
          hasExplicitTitle: parsed.hasExplicitTitle,
          hasValidCategory: parsed.hasValidCategory,
          entry: {
            slug,
            title: parsed.title,
            category: parsed.category,
            tags: parsed.tags,
            summary: parsed.summary,
            isCore: parsed.isCore || this.coreSlugSet.has(slug.toLowerCase()),
            sourcePath: fileSnapshot.filePath,
            content: parsed.body,
            rawMarkdown,
            patterns: parsed.patterns,
          },
        });
      }
    }

    const sortedRecords = Array.from(bySlug.values()).sort((left, right) => {
      if (left.entry.isCore !== right.entry.isCore) {
        return left.entry.isCore ? -1 : 1;
      }
      return left.entry.slug.localeCompare(right.entry.slug);
    });

    this.cachedSnapshotKey = snapshotKey;
    this.cachedRecords = sortedRecords;
    return sortedRecords;
  }
}
