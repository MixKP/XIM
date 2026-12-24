import {
  MARKDOWN_RULE_DEFINITIONS,
  type MarkdownDocumentStructure,
  type MarkdownLintConfig,
  type MarkdownRuleOptionMap,
  type MarkdownRuleSetting,
  type ParsedAtxHeading,
  type ParsedFenceOpening,
  type ResolvedMarkdownRuleSetting,
} from "../../model/markdown-lint-config.js";

const isPlainOptionRecord = (value: unknown): value is MarkdownRuleOptionMap =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const countLeadingIndent = (line: string): number => {
  let index = 0;
  while (index < line.length && (line[index] === " " || line[index] === "\t")) {
    index += 1;
  }
  return index;
};

const isOnlyHashes = (segment: string): boolean => {
  for (let index = 0; index < segment.length; index += 1) {
    if (segment[index] !== "#") {
      return false;
    }
  }
  return true;
};

const stripClosingAtxHashes = (rawText: string): string => {
  const trimmed = rawText.trim();
  let end = trimmed.length;
  while (end > 0 && trimmed[end - 1] === "#") {
    end -= 1;
  }
  const hasSeparator = end === 0 || trimmed[end - 1] === " " || trimmed[end - 1] === "\t";
  return end < trimmed.length && hasSeparator ? trimmed.slice(0, end).trim() : trimmed;
};

const stripTrailingDocumentNewline = (content: string, hasTrailingNewline: boolean): string => {
  if (content.endsWith("\r\n")) {
    return content.slice(0, -2);
  }
  if (hasTrailingNewline) {
    return content.slice(0, -1);
  }
  return content;
};

const findFrontmatterEnd = (lines: readonly string[]): number => {
  if (lines.length < 2 || lines[0] !== "---") {
    return -1;
  }
  for (let idx = 1; idx < lines.length; idx += 1) {
    if (lines[idx] === "---" || lines[idx] === "...") {
      return idx;
    }
  }
  return -1;
};

class MarkdownSyntaxService {
  public resolveRuleSetting(
    config: MarkdownLintConfig,
    ruleCode: string,
  ): ResolvedMarkdownRuleSetting {
    const def = MARKDOWN_RULE_DEFINITIONS[ruleCode];
    const candidates: readonly string[] =
      def !== undefined ? [ruleCode, ...def.aliases] : [ruleCode];
    for (const key of candidates) {
      const setting: MarkdownRuleSetting | undefined = config[key];
      if (setting !== undefined) {
        return {
          isEnabled: setting !== false,
          options: isPlainOptionRecord(setting) ? setting : null,
        };
      }
    }
    return { isEnabled: config["default"] !== false, options: null };
  }

  public readBoolOpt(
    options: MarkdownRuleOptionMap | null,
    key: string,
    fallback: boolean,
  ): boolean {
    const value: unknown = options?.[key];
    return typeof value === "boolean" ? value : fallback;
  }

  public readNumOpt(options: MarkdownRuleOptionMap | null, key: string, fallback: number): number {
    const value: unknown = options?.[key];
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
  }

  public readStrOpt(options: MarkdownRuleOptionMap | null, key: string, fallback: string): string {
    const value: unknown = options?.[key];
    return typeof value === "string" ? value : fallback;
  }

  public countLeadingSpaces(line: string): number {
    let index = 0;
    while (index < line.length && line[index] === " ") {
      index += 1;
    }
    return index;
  }

  public countTrailingSpaces(line: string): number {
    let index = line.length;
    while (index > 0 && line[index - 1] === " ") {
      index -= 1;
    }
    return line.length - index;
  }

  public isBlankLine(line: string): boolean {
    return line.trim().length === 0;
  }

  public parseFenceOpening(line: string): ParsedFenceOpening | null {
    const indentEnd = countLeadingIndent(line);
    const fenceChar = line[indentEnd];
    if (fenceChar !== "`" && fenceChar !== "~") {
      return null;
    }
    let end = indentEnd;
    while (end < line.length && line[end] === fenceChar) {
      end += 1;
    }
    const fenceLen = end - indentEnd;
    if (fenceLen < 3) {
      return null;
    }
    const rest = line.slice(end);
    if (fenceChar === "`" && rest.includes("`")) {
      return null;
    }
    return { fenceChar, fenceLen, infoString: rest.trim() };
  }

  public isFenceClosingLine(line: string, fenceChar: string, fenceLen: number): boolean {
    const indentEnd = countLeadingIndent(line);
    let end = indentEnd;
    while (end < line.length && line[end] === fenceChar) {
      end += 1;
    }
    if (end - indentEnd < fenceLen) {
      return false;
    }
    for (let idx = end; idx < line.length; idx += 1) {
      if (line[idx] !== " " && line[idx] !== "\t") {
        return false;
      }
    }
    return true;
  }

  public parseAtxHeading(line: string): ParsedAtxHeading | null {
    const leadingSpaces = this.countLeadingSpaces(line);
    if (leadingSpaces > 3 || line[leadingSpaces] !== "#") {
      return null;
    }
    let end = leadingSpaces;
    while (end < line.length && line[end] === "#") {
      end += 1;
    }
    const hashCount = end - leadingSpaces;
    if (hashCount < 1 || hashCount > 6) {
      return null;
    }
    if (end < line.length && line[end] !== " " && line[end] !== "\t") {
      if (leadingSpaces === 0 && !isOnlyHashes(line.slice(end))) {
        return {
          kind: "missing-space",
          level: hashCount,
          leadingSpaces,
          hasMultipleSpaces: false,
          text: stripClosingAtxHashes(line.slice(end)),
        };
      }
      return null;
    }
    let spaceEnd = end;
    while (spaceEnd < line.length && line[spaceEnd] === " ") {
      spaceEnd += 1;
    }
    return {
      kind: "valid",
      level: hashCount,
      leadingSpaces,
      hasMultipleSpaces: spaceEnd - end > 1,
      text: stripClosingAtxHashes(line.slice(spaceEnd)),
    };
  }

  public isThematicBreak(line: string): boolean {
    const leadingSpaces = this.countLeadingSpaces(line);
    const marker = leadingSpaces <= 3 ? line[leadingSpaces] : undefined;
    if (marker !== "-" && marker !== "*" && marker !== "_") {
      return false;
    }
    let markerCount = 0;
    for (let idx = leadingSpaces; idx < line.length; idx += 1) {
      const ch = line[idx];
      if (ch === marker) {
        markerCount += 1;
      } else if (ch !== " " && ch !== "\t") {
        return false;
      }
    }
    return markerCount >= 3;
  }

  public isListItemMarker(line: string): boolean {
    if (this.isThematicBreak(line)) {
      return false;
    }
    const indent = this.countLeadingSpaces(line);
    const first = line[indent];
    if (first === "-" || first === "*" || first === "+") {
      const next = line[indent + 1];
      return next === undefined || next === " " || next === "\t";
    }
    let digitEnd = indent;
    while (
      digitEnd < line.length &&
      (line[digitEnd] ?? "") >= "0" &&
      (line[digitEnd] ?? "") <= "9"
    ) {
      digitEnd += 1;
    }
    const digitCount = digitEnd - indent;
    const delimiter = line[digitEnd];
    const afterDelimiter = line[digitEnd + 1];
    return (
      digitCount >= 1 &&
      digitCount <= 9 &&
      (delimiter === "." || delimiter === ")") &&
      (afterDelimiter === undefined || afterDelimiter === " " || afterDelimiter === "\t")
    );
  }

  public isListContinuationLine(
    line: string,
    isFenceOpen: boolean,
    isHeadingLine: boolean,
  ): boolean {
    return (
      !this.isBlankLine(line) &&
      !isFenceOpen &&
      !isHeadingLine &&
      !this.isThematicBreak(line) &&
      this.countLeadingSpaces(line) >= 2
    );
  }

  public hasFrontmatterTitleKey(
    lines: readonly string[],
    frontmatterEndIndex: number,
    titlePattern: string,
  ): boolean {
    if (frontmatterEndIndex < 1 || titlePattern.length === 0) {
      return false;
    }
    for (let idx = 1; idx < frontmatterEndIndex; idx += 1) {
      const lower = (lines[idx] ?? "").trimStart().toLowerCase();
      if (lower.startsWith("title:") || lower.startsWith("title=")) {
        return true;
      }
    }
    return false;
  }

  public findFirstVisibleBodyLineIndex(lines: readonly string[], bodyStartIndex: number): number {
    let isInsideHtmlComment = false;
    for (let idx = bodyStartIndex; idx < lines.length; idx += 1) {
      const trimmed = (lines[idx] ?? "").trim();
      if (isInsideHtmlComment) {
        if (trimmed.includes("-->")) {
          isInsideHtmlComment = false;
        }
        continue;
      }
      if (trimmed.length === 0) {
        continue;
      }
      if (trimmed.startsWith("<!--")) {
        if (!trimmed.includes("-->")) {
          isInsideHtmlComment = true;
        }
        continue;
      }
      return idx;
    }
    return -1;
  }

  public parseDocument(content: string): MarkdownDocumentStructure {
    const lineEnding = content.includes("\r\n") ? "\r\n" : "\n";
    const hasTrailingNewline = content.endsWith("\n");
    const normalized = stripTrailingDocumentNewline(content, hasTrailingNewline);
    const lines = normalized.split(/\r?\n/);
    const frontmatterEndIndex = findFrontmatterEnd(lines);
    const bodyStartIndex = frontmatterEndIndex >= 0 ? frontmatterEndIndex + 1 : 0;

    const isFenceLineFlags = new Array<boolean>(lines.length).fill(false);
    const isFenceOpenFlags = new Array<boolean>(lines.length).fill(false);
    const isFenceCloseFlags = new Array<boolean>(lines.length).fill(false);
    const fenceOpenings = new Map<number, ParsedFenceOpening>();

    let activeFence: ParsedFenceOpening | null = null;
    for (let idx = bodyStartIndex; idx < lines.length; idx += 1) {
      const line = lines[idx] ?? "";
      if (activeFence === null) {
        const opening = this.parseFenceOpening(line);
        if (opening !== null) {
          activeFence = opening;
          isFenceLineFlags[idx] = true;
          isFenceOpenFlags[idx] = true;
          fenceOpenings.set(idx, opening);
        }
        continue;
      }
      isFenceLineFlags[idx] = true;
      if (this.isFenceClosingLine(line, activeFence.fenceChar, activeFence.fenceLen)) {
        isFenceCloseFlags[idx] = true;
        activeFence = null;
      }
    }

    return {
      lines,
      hasTrailingNewline,
      lineEnding,
      frontmatterEndIndex,
      bodyStartIndex,
      isFenceLineFlags,
      isFenceOpenFlags,
      isFenceCloseFlags,
      fenceOpenings,
    };
  }
}

export const markdownSyntaxService = new MarkdownSyntaxService();
