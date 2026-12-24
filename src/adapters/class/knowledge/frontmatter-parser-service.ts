import { knowledgeService } from "../../../domain/class/knowledge/knowledge-service.js";
import type { KnowledgeCategory, PatternRule } from "../../../domain/model/knowledge.js";
import type { ParsedKnowledgeMarkdown } from "../../model/parsed-knowledge-markdown.js";

interface MutableTopLevelDraft {
  title: string;
  category: KnowledgeCategory;
  tags: string[];
  summary: string;
  isCore: boolean;
  hasExplicitTitle: boolean;
  hasValidCategory: boolean;
}

interface MutablePatternDraft {
  patternName?: string;
  classification?: string;
  problemSignals?: string[];
  whenToUse?: string;
  stopRule?: string;
}

type BlockScalarMode = "folded" | "literal";

const countLeadingSpaces = (line: string): number => {
  let count = 0;
  while (count < line.length && line[count] === " ") {
    count += 1;
  }
  return count;
};

const stripQuotes = (rawValue: string): string => {
  const trimmed = rawValue.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
};

const splitInlineArrayElements = (inner: string): string[] => {
  const elements: string[] = [];
  let current = "";
  let activeQuote: '"' | "'" | null = null;

  for (let index = 0; index < inner.length; index += 1) {
    const ch = inner[index] ?? "";
    if (activeQuote !== null) {
      if (ch === activeQuote) {
        activeQuote = null;
      }
      current += ch;
      continue;
    }

    if (ch === '"' || ch === "'") {
      activeQuote = ch;
      current += ch;
    } else if (ch === ",") {
      const cleaned = stripQuotes(current);
      if (cleaned.length > 0) {
        elements.push(cleaned);
      }
      current = "";
    } else {
      current += ch;
    }
  }

  const trailing = stripQuotes(current);
  if (trailing.length > 0) {
    elements.push(trailing);
  }
  return elements;
};

const parseInlineStringArray = (rawValue: string): string[] => {
  const trimmed = rawValue.trim();
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) {
    return trimmed.length > 0 ? [stripQuotes(trimmed)] : [];
  }
  const inner = trimmed.slice(1, -1).trim();
  if (inner.length === 0) {
    return [];
  }
  return splitInlineArrayElements(inner);
};

const splitKeyValue = (line: string): { readonly key: string; readonly value: string } | null => {
  const colonIndex = line.indexOf(":");
  if (colonIndex === -1) {
    return null;
  }
  return {
    key: line.slice(0, colonIndex).trim(),
    value: line.slice(colonIndex + 1).trim(),
  };
};

const resolveBlockScalarMode = (rawValue: string): BlockScalarMode | null => {
  if (rawValue === ">" || rawValue === ">-") {
    return "folded";
  }
  if (rawValue === "|" || rawValue === "|-") {
    return "literal";
  }
  return null;
};

const readBlockScalar = (
  lines: readonly string[],
  startIndex: number,
  parentIndent: number,
  mode: BlockScalarMode,
): { readonly value: string; readonly nextIndex: number } => {
  const collected: string[] = [];
  let cursor = startIndex;

  while (cursor + 1 < lines.length) {
    const candidate = lines[cursor + 1] ?? "";
    const trimmed = candidate.trim();
    if (trimmed.length === 0) {
      cursor += 1;
      continue;
    }
    const indent = countLeadingSpaces(candidate);
    if (indent <= parentIndent) {
      break;
    }
    collected.push(trimmed);
    cursor += 1;
  }

  const separator = mode === "folded" ? " " : "\n";
  return {
    value: collected.join(separator),
    nextIndex: cursor,
  };
};

const readBlockListItems = (
  lines: readonly string[],
  startIndex: number,
  parentIndent: number,
): { readonly items: string[]; readonly nextIndex: number } => {
  const items: string[] = [];
  let cursor = startIndex;

  while (cursor + 1 < lines.length) {
    const candidate = lines[cursor + 1] ?? "";
    const trimmed = candidate.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      cursor += 1;
      continue;
    }
    const indent = countLeadingSpaces(candidate);
    if (indent <= parentIndent || !trimmed.startsWith("- ")) {
      break;
    }
    const cleaned = stripQuotes(trimmed.slice(2));
    if (cleaned.length > 0) {
      items.push(cleaned);
    }
    cursor += 1;
  }

  return { items, nextIndex: cursor };
};

const extractFrontmatterAndBody = (
  normalizedMarkdown: string,
): { readonly frontmatter: string; readonly body: string } | null => {
  if (!normalizedMarkdown.startsWith("---\n")) {
    return null;
  }
  const closingIndex = normalizedMarkdown.indexOf("\n---\n", 4);
  if (closingIndex === -1) {
    return null;
  }
  return {
    frontmatter: normalizedMarkdown.slice(4, closingIndex),
    body: normalizedMarkdown.slice(closingIndex + 5).trim(),
  };
};

const consumeBracketContinuation = (
  lines: readonly string[],
  startIndex: number,
  initialParts: readonly string[],
): { readonly joined: string; readonly endIndex: number } => {
  const arrayParts: string[] = [...initialParts];
  let cursor = startIndex;

  while (cursor + 1 < lines.length) {
    cursor += 1;
    const part = (lines[cursor] ?? "").trim();
    if (part.length > 0) {
      arrayParts.push(part);
    }
    if (part.endsWith("]")) {
      break;
    }
  }

  return { joined: arrayParts.join(" "), endIndex: cursor };
};

const collapseMultiLineBracketArrays = (lines: readonly string[]): string[] => {
  const collapsed: string[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const currentLine = lines[index] ?? "";
    const trimmed = currentLine.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      continue;
    }

    const colonIndex = currentLine.indexOf(":");
    const rawValue = colonIndex === -1 ? "" : currentLine.slice(colonIndex + 1).trim();
    const nextTrimmed = (lines[index + 1] ?? "").trim();
    const isInlineUnclosed = rawValue.startsWith("[") && !rawValue.endsWith("]");
    const isNextLineArrayStart =
      colonIndex !== -1 && rawValue.length === 0 && nextTrimmed.startsWith("[");

    if (!isInlineUnclosed && !isNextLineArrayStart) {
      collapsed.push(currentLine);
      continue;
    }

    const keyPrefix = currentLine.slice(0, colonIndex + 1);
    const continued = consumeBracketContinuation(lines, index, isInlineUnclosed ? [rawValue] : []);
    index = continued.endIndex;
    collapsed.push(`${keyPrefix} ${continued.joined}`);
  }

  return collapsed;
};

const finalizePatternDraft = (draft: MutablePatternDraft | null): PatternRule | null => {
  if (draft === null || !draft.patternName) {
    return null;
  }
  return {
    patternName: draft.patternName,
    classification: draft.classification,
    problemSignals: draft.problemSignals ?? [],
    whenToUse: draft.whenToUse ?? "",
    stopRule: draft.stopRule ?? "",
  };
};

const applyPatternField = (draft: MutablePatternDraft, key: string, rawValue: string): void => {
  if (key === "patternName") {
    draft.patternName = stripQuotes(rawValue);
  } else if (key === "classification") {
    draft.classification = stripQuotes(rawValue);
  } else if (key === "problemSignals") {
    draft.problemSignals = parseInlineStringArray(rawValue);
  } else if (key === "whenToUse") {
    draft.whenToUse = stripQuotes(rawValue);
  } else if (key === "stopRule") {
    draft.stopRule = stripQuotes(rawValue);
  }
};

const createInitialPatternDraft = (itemText: string): MutablePatternDraft => {
  const draft: MutablePatternDraft = {};
  const entry = splitKeyValue(itemText);
  if (entry !== null) {
    applyPatternField(draft, entry.key, entry.value);
  }
  return draft;
};

const applyPatternKeyValueAtLine = (
  patternLines: readonly string[],
  index: number,
  indent: number,
  draft: MutablePatternDraft,
): number => {
  const entry = splitKeyValue((patternLines[index] ?? "").trim());
  if (entry === null) {
    return index;
  }

  const blockMode = resolveBlockScalarMode(entry.value);
  if (blockMode !== null) {
    const scalar = readBlockScalar(patternLines, index, indent, blockMode);
    applyPatternField(draft, entry.key, scalar.value);
    return scalar.nextIndex;
  }

  if (entry.key === "problemSignals" && entry.value.length === 0) {
    const listResult = readBlockListItems(patternLines, index, indent);
    draft.problemSignals = listResult.items;
    return listResult.nextIndex;
  }

  applyPatternField(draft, entry.key, entry.value);
  return index;
};

const parsePatternLines = (patternLines: readonly string[]): PatternRule[] => {
  const patterns: PatternRule[] = [];
  let currentPattern: MutablePatternDraft | null = null;

  for (let index = 0; index < patternLines.length; index += 1) {
    const line = patternLines[index] ?? "";
    const trimmed = line.trim();
    const indent = countLeadingSpaces(line);

    if (trimmed.startsWith("- ") && indent <= 2) {
      const finalized = finalizePatternDraft(currentPattern);
      if (finalized !== null) {
        patterns.push(finalized);
      }
      currentPattern = createInitialPatternDraft(trimmed.slice(2).trim());
      continue;
    }

    if (currentPattern !== null) {
      index = applyPatternKeyValueAtLine(patternLines, index, indent, currentPattern);
    }
  }

  const trailingPattern = finalizePatternDraft(currentPattern);
  if (trailingPattern !== null) {
    patterns.push(trailingPattern);
  }
  return patterns;
};

const applyTopLevelField = (draft: MutableTopLevelDraft, key: string, rawValue: string): void => {
  if (key === "title") {
    const stripped = stripQuotes(rawValue);
    if (stripped.length > 0) {
      draft.title = stripped;
      draft.hasExplicitTitle = true;
    }
  } else if (key === "category") {
    const stripped = stripQuotes(rawValue);
    if (knowledgeService.isKnowledgeCategory(stripped)) {
      draft.category = stripped;
      draft.hasValidCategory = true;
    }
  } else if (key === "tags") {
    draft.tags = parseInlineStringArray(rawValue);
  } else if (key === "summary") {
    draft.summary = stripQuotes(rawValue);
  } else if (key === "isCore") {
    draft.isCore = rawValue.toLowerCase() === "true";
  }
};

const parseKnowledgeMarkdown = (
  rawMarkdown: string,
  fallbackSlug: string,
): ParsedKnowledgeMarkdown => {
  const normalized = rawMarkdown.replace(/\r\n/g, "\n");
  const extracted = extractFrontmatterAndBody(normalized);

  if (extracted === null) {
    return {
      title: fallbackSlug,
      category: "general",
      tags: [],
      summary: "",
      isCore: false,
      hasFrontmatter: false,
      hasExplicitTitle: false,
      hasValidCategory: false,
      patterns: [],
      body: normalized.trim(),
    };
  }

  const logicalLines = collapseMultiLineBracketArrays(extracted.frontmatter.split("\n"));
  const topLevel: MutableTopLevelDraft = {
    title: fallbackSlug,
    category: "general",
    tags: [],
    summary: "",
    isCore: false,
    hasExplicitTitle: false,
    hasValidCategory: false,
  };
  const patternLines: string[] = [];
  let isReadingPatterns = false;

  for (let index = 0; index < logicalLines.length; index += 1) {
    const line = logicalLines[index] ?? "";
    if (isReadingPatterns && (line.startsWith("  ") || line.startsWith("- "))) {
      patternLines.push(line);
      continue;
    }
    isReadingPatterns = false;

    const entry = splitKeyValue(line);
    if (entry === null) {
      continue;
    }
    if (entry.key === "patterns") {
      isReadingPatterns = true;
      continue;
    }

    const indent = countLeadingSpaces(line);
    const blockMode = resolveBlockScalarMode(entry.value);
    if (blockMode !== null) {
      const scalar = readBlockScalar(logicalLines, index, indent, blockMode);
      applyTopLevelField(topLevel, entry.key, scalar.value);
      index = scalar.nextIndex;
      continue;
    }

    if (entry.key === "tags" && entry.value.length === 0) {
      const listResult = readBlockListItems(logicalLines, index, indent);
      topLevel.tags = listResult.items;
      index = listResult.nextIndex;
      continue;
    }

    applyTopLevelField(topLevel, entry.key, entry.value);
  }

  return {
    title: topLevel.title,
    category: topLevel.category,
    tags: topLevel.tags,
    summary: topLevel.summary,
    isCore: topLevel.isCore,
    hasFrontmatter: true,
    hasExplicitTitle: topLevel.hasExplicitTitle,
    hasValidCategory: topLevel.hasValidCategory,
    patterns: parsePatternLines(patternLines),
    body: extracted.body,
  };
};

class FrontmatterParserService {
  public parseKnowledgeMarkdown(
    rawMarkdown: string,
    fallbackTitle: string,
  ): ParsedKnowledgeMarkdown {
    return parseKnowledgeMarkdown(rawMarkdown, fallbackTitle);
  }
}

export const frontmatterParserService = new FrontmatterParserService();
