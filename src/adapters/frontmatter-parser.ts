import type { KnowledgeCategory, PatternRule } from "../domain/knowledge.js";

const VALID_CATEGORIES = new Set<KnowledgeCategory>([
  "anti-slop",
  "architecture",
  "design-pattern",
  "naming",
  "principle",
  "workflow",
  "general",
]);

export interface ParsedKnowledgeMarkdown {
  readonly title: string;
  readonly category: KnowledgeCategory;
  readonly tags: readonly string[];
  readonly summary: string;
  readonly isCore: boolean;
  readonly patterns: readonly PatternRule[];
  readonly body: string;
}

interface MutablePatternDraft {
  patternName?: string;
  classification?: string;
  problemSignals?: string[];
  whenToUse?: string;
  stopRule?: string;
}

function stripQuotes(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseInlineStringArray(rawValue: string): string[] {
  const trimmed = rawValue.trim();
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) {
    return trimmed.length > 0 ? [stripQuotes(trimmed)] : [];
  }
  const inner = trimmed.slice(1, -1).trim();
  if (inner.length === 0) {
    return [];
  }
  return inner
    .split(",")
    .map((token) => stripQuotes(token))
    .filter((token) => token.length > 0);
}

function parseCategory(rawCategory: string | undefined): KnowledgeCategory {
  if (rawCategory !== undefined && VALID_CATEGORIES.has(rawCategory as KnowledgeCategory)) {
    return rawCategory as KnowledgeCategory;
  }
  return "general";
}

function finalizePatternDraft(draft: MutablePatternDraft | null): PatternRule | null {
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
}

export function parseKnowledgeMarkdown(
  rawMarkdown: string,
  fallbackSlug: string,
): ParsedKnowledgeMarkdown {
  const normalized = rawMarkdown.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return {
      title: fallbackSlug,
      category: "general",
      tags: [],
      summary: "",
      isCore: false,
      patterns: [],
      body: normalized.trim(),
    };
  }

  const closingIndex = normalized.indexOf("\n---\n", 4);
  if (closingIndex === -1) {
    return {
      title: fallbackSlug,
      category: "general",
      tags: [],
      summary: "",
      isCore: false,
      patterns: [],
      body: normalized.trim(),
    };
  }

  const frontmatterBlock = normalized.slice(4, closingIndex);
  const body = normalized.slice(closingIndex + 5).trim();
  const lines = frontmatterBlock.split("\n");

  let title = fallbackSlug;
  let category: KnowledgeCategory = "general";
  let tags: string[] = [];
  let summary = "";
  let isCore = false;
  const patterns: PatternRule[] = [];

  let isReadingPatterns = false;
  let currentPattern: MutablePatternDraft | null = null;
  let isReadingMultiLineSignals = false;
  let multiLineSignalsBuffer: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      continue;
    }

    if (isReadingMultiLineSignals && currentPattern !== null) {
      multiLineSignalsBuffer.push(trimmed);
      if (trimmed.endsWith("]")) {
        currentPattern.problemSignals = parseInlineStringArray(multiLineSignalsBuffer.join(" "));
        isReadingMultiLineSignals = false;
        multiLineSignalsBuffer = [];
      }
      continue;
    }

    if (isReadingPatterns && (line.startsWith("  ") || line.startsWith("- "))) {
      if (trimmed.startsWith("- ")) {
        const finalized = finalizePatternDraft(currentPattern);
        if (finalized !== null) {
          patterns.push(finalized);
        }
        currentPattern = {};
        const afterDash = trimmed.slice(2).trim();
        const colonIdx = afterDash.indexOf(":");
        if (colonIdx !== -1) {
          const fieldKey = afterDash.slice(0, colonIdx).trim();
          const fieldValue = afterDash.slice(colonIdx + 1).trim();
          applyPatternField(currentPattern, fieldKey, fieldValue);
        }
        continue;
      }

      if (currentPattern !== null) {
        const colonIdx = trimmed.indexOf(":");
        if (colonIdx !== -1) {
          const fieldKey = trimmed.slice(0, colonIdx).trim();
          const fieldValue = trimmed.slice(colonIdx + 1).trim();
          if (
            fieldKey === "problemSignals" &&
            (fieldValue.length === 0 || (fieldValue.startsWith("[") && !fieldValue.endsWith("]")))
          ) {
            isReadingMultiLineSignals = true;
            multiLineSignalsBuffer = fieldValue.length > 0 ? [fieldValue] : [];
          } else {
            applyPatternField(currentPattern, fieldKey, fieldValue);
          }
        }
        continue;
      }
    }

    if (isReadingPatterns) {
      const finalized = finalizePatternDraft(currentPattern);
      if (finalized !== null) {
        patterns.push(finalized);
      }
      currentPattern = null;
      isReadingPatterns = false;
    }

    const colonIndex = line.indexOf(":");
    if (colonIndex === -1) {
      continue;
    }
    const key = line.slice(0, colonIndex).trim();
    const rawValue = line.slice(colonIndex + 1).trim();

    if (key === "title") {
      title = stripQuotes(rawValue);
    } else if (key === "category") {
      category = parseCategory(stripQuotes(rawValue));
    } else if (key === "tags") {
      tags = parseInlineStringArray(rawValue);
    } else if (key === "summary") {
      summary = stripQuotes(rawValue);
    } else if (key === "isCore") {
      isCore = rawValue.toLowerCase() === "true";
    } else if (key === "patterns") {
      isReadingPatterns = true;
    }
  }

  const trailingPattern = finalizePatternDraft(currentPattern);
  if (trailingPattern !== null) {
    patterns.push(trailingPattern);
  }

  return {
    title,
    category,
    tags,
    summary,
    isCore,
    patterns,
    body,
  };
}

function applyPatternField(
  draft: MutablePatternDraft,
  fieldKey: string,
  rawFieldValue: string,
): void {
  if (fieldKey === "patternName") {
    draft.patternName = stripQuotes(rawFieldValue);
  } else if (fieldKey === "classification") {
    draft.classification = stripQuotes(rawFieldValue);
  } else if (fieldKey === "problemSignals") {
    draft.problemSignals = parseInlineStringArray(rawFieldValue);
  } else if (fieldKey === "whenToUse") {
    draft.whenToUse = stripQuotes(rawFieldValue);
  } else if (fieldKey === "stopRule") {
    draft.stopRule = stripQuotes(rawFieldValue);
  }
}
