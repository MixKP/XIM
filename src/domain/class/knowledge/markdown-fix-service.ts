import {
  DEFAULT_MARKDOWN_LINT_CONFIG,
  type MarkdownDocumentStructure,
  type MarkdownLintConfig,
  type ParsedAtxHeading,
  type ParsedFenceOpening,
} from "../../model/markdown-lint-config.js";
import { markdownSyntaxService } from "./markdown-syntax-service.js";

interface BlankLineFlags {
  readonly isMd022Enabled: boolean;
  readonly isMd031Enabled: boolean;
  readonly isMd032Enabled: boolean;
}

interface StructuralLineContext {
  readonly doc: MarkdownDocumentStructure;
  readonly index: number;
  readonly isValidHeading: boolean;
  readonly isMarker: boolean;
  readonly isCurrentInList: boolean;
  readonly isPreviousLineInList: boolean;
  readonly flags: BlankLineFlags;
}

const fixHeadingLine = (
  rawLine: string,
  parsed: ParsedAtxHeading,
  isMd018Enabled: boolean,
  isMd019Enabled: boolean,
  isMd023Enabled: boolean,
): string => {
  if (parsed.kind === "missing-space") {
    return isMd018Enabled ? `${"#".repeat(parsed.level)} ${rawLine.slice(parsed.level)}` : rawLine;
  }
  let line =
    isMd023Enabled && parsed.leadingSpaces > 0 ? rawLine.slice(parsed.leadingSpaces) : rawLine;
  if (isMd019Enabled && parsed.hasMultipleSpaces) {
    line = `${"#".repeat(parsed.level)} ${line.slice(parsed.level).trimStart()}`;
  }
  return line;
};

const fixLineLevelIssues = (
  doc: MarkdownDocumentStructure,
  config: MarkdownLintConfig,
): readonly string[] => {
  const md009 = markdownSyntaxService.resolveRuleSetting(config, "MD009");
  const md010 = markdownSyntaxService.resolveRuleSetting(config, "MD010");
  const md018 = markdownSyntaxService.resolveRuleSetting(config, "MD018");
  const md019 = markdownSyntaxService.resolveRuleSetting(config, "MD019");
  const md023 = markdownSyntaxService.resolveRuleSetting(config, "MD023");

  const brSpaces = markdownSyntaxService.readNumOpt(md009.options, "br_spaces", 2);
  const isStrictTrailing = markdownSyntaxService.readBoolOpt(md009.options, "strict", false);
  const shouldFixCodeTabs = markdownSyntaxService.readBoolOpt(md010.options, "code_blocks", true);

  return doc.lines.map((rawLine, idx) => {
    if (idx < doc.bodyStartIndex) {
      return rawLine;
    }
    let line = rawLine;
    const isFenceLine = doc.isFenceLineFlags[idx] === true;
    if (md010.isEnabled && (!isFenceLine || shouldFixCodeTabs) && line.includes("\t")) {
      line = line.replace(/\t/g, "  ");
    }
    if (isFenceLine) {
      return line;
    }
    const parsed = markdownSyntaxService.parseAtxHeading(line);
    if (parsed !== null) {
      line = fixHeadingLine(line, parsed, md018.isEnabled, md019.isEnabled, md023.isEnabled);
    }
    if (md009.isEnabled) {
      const trailingCount = markdownSyntaxService.countTrailingSpaces(line);
      const isAllowedBreak = !isStrictTrailing && brSpaces >= 2 && trailingCount === brSpaces;
      if (trailingCount > 0 && !isAllowedBreak) {
        line = line.slice(0, line.length - trailingCount);
      }
    }
    return line;
  });
};

const isNextLinePartOfList = (doc: MarkdownDocumentStructure, nextIndex: number): boolean => {
  const nextLine = doc.lines[nextIndex] ?? "";
  if (markdownSyntaxService.isListItemMarker(nextLine)) {
    return true;
  }
  const isNextFenceOpen = doc.isFenceOpenFlags[nextIndex] === true;
  const isNextHeading = markdownSyntaxService.parseAtxHeading(nextLine) !== null;
  return markdownSyntaxService.isListContinuationLine(nextLine, isNextFenceOpen, isNextHeading);
};

const shouldInsertBlankBeforeLine = (
  ctx: StructuralLineContext,
  output: readonly string[],
): boolean => {
  if (output.length <= ctx.doc.bodyStartIndex) {
    return false;
  }
  if (markdownSyntaxService.isBlankLine(output[output.length - 1] ?? "")) {
    return false;
  }
  const isFenceOpen = ctx.doc.isFenceOpenFlags[ctx.index] === true;
  return (
    (ctx.flags.isMd022Enabled && ctx.isValidHeading) ||
    (ctx.flags.isMd031Enabled && isFenceOpen) ||
    (ctx.flags.isMd032Enabled && ctx.isMarker && !ctx.isPreviousLineInList)
  );
};

const shouldInsertBlankAfterLine = (ctx: StructuralLineContext): boolean => {
  const nextIndex = ctx.index + 1;
  if (nextIndex >= ctx.doc.lines.length) {
    return false;
  }
  if (markdownSyntaxService.isBlankLine(ctx.doc.lines[nextIndex] ?? "")) {
    return false;
  }
  const isFenceClose = ctx.doc.isFenceCloseFlags[ctx.index] === true;
  if (
    (ctx.flags.isMd022Enabled && ctx.isValidHeading) ||
    (ctx.flags.isMd031Enabled && isFenceClose)
  ) {
    return true;
  }
  return (
    ctx.flags.isMd032Enabled && ctx.isCurrentInList && !isNextLinePartOfList(ctx.doc, nextIndex)
  );
};

interface BlankCollapseState {
  readonly collapsed: string[];
  activeFence: ParsedFenceOpening | null;
  consecutiveBlanks: number;
}

const processBodyLineForBlankCollapse = (
  state: BlankCollapseState,
  line: string,
  maxBlanks: number,
): void => {
  if (state.activeFence !== null) {
    if (
      markdownSyntaxService.isFenceClosingLine(
        line,
        state.activeFence.fenceChar,
        state.activeFence.fenceLen,
      )
    ) {
      state.activeFence = null;
    }
    state.consecutiveBlanks = 0;
    state.collapsed.push(line);
    return;
  }

  const opening = markdownSyntaxService.parseFenceOpening(line);
  if (opening !== null) {
    state.activeFence = opening;
    state.consecutiveBlanks = 0;
    state.collapsed.push(line);
    return;
  }

  if (markdownSyntaxService.isBlankLine(line)) {
    state.consecutiveBlanks += 1;
    if (state.consecutiveBlanks <= maxBlanks) {
      state.collapsed.push(line);
    }
    return;
  }

  state.consecutiveBlanks = 0;
  state.collapsed.push(line);
};

const collapseExcessBlanks = (
  lines: readonly string[],
  bodyStartIndex: number,
  maxBlanks: number,
): readonly string[] => {
  const state: BlankCollapseState = {
    collapsed: [],
    activeFence: null,
    consecutiveBlanks: 0,
  };

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx] ?? "";
    if (idx < bodyStartIndex) {
      state.collapsed.push(line);
      continue;
    }
    processBodyLineForBlankCollapse(state, line, maxBlanks);
  }
  return state.collapsed;
};

const insertStructuralBlanks = (
  doc: MarkdownDocumentStructure,
  config: MarkdownLintConfig,
): readonly string[] => {
  const md012 = markdownSyntaxService.resolveRuleSetting(config, "MD012");
  const flags: BlankLineFlags = {
    isMd022Enabled: markdownSyntaxService.resolveRuleSetting(config, "MD022").isEnabled,
    isMd031Enabled: markdownSyntaxService.resolveRuleSetting(config, "MD031").isEnabled,
    isMd032Enabled: markdownSyntaxService.resolveRuleSetting(config, "MD032").isEnabled,
  };

  const output: string[] = [];
  let isPreviousLineInList = false;

  for (let idx = 0; idx < doc.lines.length; idx += 1) {
    const line = doc.lines[idx] ?? "";
    if (idx < doc.bodyStartIndex) {
      output.push(line);
      continue;
    }
    const isFenceLine = doc.isFenceLineFlags[idx] === true;
    const parsedHeading = isFenceLine ? null : markdownSyntaxService.parseAtxHeading(line);
    const isValidHeading = parsedHeading !== null && parsedHeading.kind === "valid";
    const isMarker = !isFenceLine && markdownSyntaxService.isListItemMarker(line);
    const isCurrentInList: boolean =
      !isFenceLine &&
      (isMarker ||
        (isPreviousLineInList &&
          markdownSyntaxService.isListContinuationLine(line, false, parsedHeading !== null)));

    const ctx: StructuralLineContext = {
      doc,
      index: idx,
      isValidHeading,
      isMarker,
      isCurrentInList,
      isPreviousLineInList,
      flags,
    };
    if (shouldInsertBlankBeforeLine(ctx, output)) {
      output.push("");
    }
    output.push(line);
    if (shouldInsertBlankAfterLine(ctx)) {
      output.push("");
    }
    isPreviousLineInList = isCurrentInList;
  }

  return md012.isEnabled
    ? collapseExcessBlanks(
        output,
        doc.bodyStartIndex,
        markdownSyntaxService.readNumOpt(md012.options, "maximum", 1),
      )
    : output;
};

class MarkdownFixService {
  public fix(content: string, config?: MarkdownLintConfig): string {
    if (content.length === 0) {
      return "";
    }
    const activeConfig = config ?? DEFAULT_MARKDOWN_LINT_CONFIG;
    const initialDoc = markdownSyntaxService.parseDocument(content);
    const lineFixed = fixLineLevelIssues(initialDoc, activeConfig);
    const trailingSep = initialDoc.hasTrailingNewline ? initialDoc.lineEnding : "";
    const passOneText = `${lineFixed.join(initialDoc.lineEnding)}${trailingSep}`;
    const secondDoc = markdownSyntaxService.parseDocument(passOneText);
    const structuralFixed = insertStructuralBlanks(secondDoc, activeConfig);

    const md047 = markdownSyntaxService.resolveRuleSetting(activeConfig, "MD047");
    const shouldEndWithNewline = md047.isEnabled || initialDoc.hasTrailingNewline;
    const trimmedEnd = [...structuralFixed];
    while (
      trimmedEnd.length > 0 &&
      markdownSyntaxService.isBlankLine(trimmedEnd[trimmedEnd.length - 1] ?? "")
    ) {
      trimmedEnd.pop();
    }
    if (trimmedEnd.length === 0) {
      return shouldEndWithNewline ? initialDoc.lineEnding : "";
    }
    return `${trimmedEnd.join(initialDoc.lineEnding)}${shouldEndWithNewline ? initialDoc.lineEnding : ""}`;
  }
}

export const markdownFixService = new MarkdownFixService();
